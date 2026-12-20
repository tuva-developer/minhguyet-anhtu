"""Export only the selected prewedding photos; never modify originals."""
import argparse
from concurrent.futures import ThreadPoolExecutor, as_completed
import hashlib
import io
import json
from pathlib import Path
from PIL import Image, ImageCms, ImageOps

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('source', type=Path)
parser.add_argument('--selection', type=Path, default=ROOT/'src/data/prewedding-selection.json')
parser.add_argument('--output', type=Path, default=ROOT/'public/images/prewedding')
parser.add_argument('--quality', type=int, default=90)
parser.add_argument('--preview-quality', type=int, help='Use a separate WebP quality for smaller responsive variants')
parser.add_argument('--max-edge', type=int, default=3840)
parser.add_argument('--max-bytes', type=int, help='Limit each WebP to this size, in bytes')
parser.add_argument('--workers', type=int, default=2)
parser.add_argument('--update-retouched', action='store_true', help='Merge supplied retouched photos into the existing album without replacing other entries')
args = parser.parse_args()
if args.max_bytes is not None and args.max_bytes <= 0:
    parser.error('--max-bytes must be positive')
selection = json.loads(args.selection.read_text(encoding='utf-8'))
all_jobs = [(code, concept['id']) for concept in selection['concepts'] for code in concept['photos']]
if len({code for code, _ in all_jobs}) != len(all_jobs):
    raise ValueError('Duplicate IDs in the selected-photo list')
sources = {p.stem.upper():p for p in args.source.iterdir() if p.is_file() and p.suffix.lower() in {'.jpg','.jpeg','.png','.webp'}}
jobs = [(code, concept) for code, concept in all_jobs if not args.update_retouched or code in sources]
if not jobs:
    raise FileNotFoundError('No selected photos found in the supplied folder')
missing = [code for code, _ in jobs if code not in sources]
if missing:
    raise FileNotFoundError('Missing selected photos: '+', '.join(missing))
args.output.mkdir(parents=True, exist_ok=True)
srgb = ImageCms.createProfile('sRGB')

def encode_webp(image, quality):
    with io.BytesIO() as buffer:
        image.save(buffer, 'WEBP', quality=quality, method=5)
        return buffer.getvalue()


def fit_webp(image):
    # Preserve detail by reducing dimensions when a quality-only change
    # would require going below the quality floor.
    quality_floor = min(78, args.quality)
    qualities = [*range(args.quality, quality_floor, -4), quality_floor]
    while True:
        for quality in qualities:
            data = encode_webp(image, quality)
            if len(data) <= args.max_bytes:
                return image, quality, data
        if max(image.size) <= 640:
            raise ValueError('Cannot meet --max-bytes at the minimum web resolution')
        max_edge = max(640, round(max(image.size) * .88))
        image.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)


def export(job):
    code, concept = job
    source = sources[code]
    with Image.open(source) as original:
        icc = original.info.get('icc_profile')
        image = ImageOps.exif_transpose(original).convert('RGB')
        source_size = image.size
        if icc:
            image = ImageCms.profileToProfile(image, ImageCms.ImageCmsProfile(io.BytesIO(icc)), srgb, outputMode='RGB')
    image.thumbnail((args.max_edge,args.max_edge),Image.Resampling.LANCZOS)
    quality = args.quality
    full_webp = None
    if args.max_bytes is not None:
        image, quality, full_webp = fit_webp(image)
    stem = code.lower().replace('_','-')
    candidates = []
    sizes = sorted({width for width in [640,1280,1920,image.width] if width <= image.width})
    output_bytes = 0
    for width in sizes:
        resized = image if width == image.width else image.resize((width,round(image.height*width/image.width)),Image.Resampling.LANCZOS)
        filename = f'{stem}.webp' if width == image.width else f'{stem}-{width}.webp'
        path = args.output/filename
        variant_quality = quality
        if width < image.width and args.preview_quality is not None:
            variant_quality = min(quality, args.preview_quality)
        data = full_webp if width == image.width and full_webp is not None else encode_webp(resized, variant_quality)
        if args.max_bytes is not None and len(data) > args.max_bytes:
            continue
        path.write_bytes(data)
        digest = hashlib.sha256(data).hexdigest()[:10]
        url = f'/images/prewedding/{filename}?v={digest}'
        candidates.append((url,width))
        output_bytes += len(data)
    return code, {
        'src':candidates[-1][0], 'width':image.width, 'height':image.height,
        'srcSet':', '.join(f'{url} {width}w' for url,width in candidates),
        'sourceId':code,'concept':concept, **({'retouched': True} if args.update_retouched else {}),
    }, {
        'id':code,'concept':concept,'source':str(source),'sourceWidth':source_size[0],'sourceHeight':source_size[1],
        'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
        'sourceBytes':source.stat().st_size,'webpBytes':output_bytes,
    }

assets_file = ROOT/'src/data/photo-assets.json'
artifact = ROOT/'artifacts/prewedding'
manifest_file = artifact/'conversion-manifest.json'
assets = json.loads(assets_file.read_text(encoding='utf-8')) if args.update_retouched else {}
manifest = {entry['id']:entry for entry in json.loads(manifest_file.read_text(encoding='utf-8'))} if args.update_retouched and manifest_file.exists() else {}
if args.update_retouched and any(code not in assets for code, _ in all_jobs):
    raise ValueError('Retouch update requires an existing complete album manifest')
completed = 0
with ThreadPoolExecutor(max_workers=args.workers) as pool:
    for result in as_completed([pool.submit(export,job) for job in jobs]):
        code, asset, entry = result.result()
        assets[code], manifest[code] = asset, entry
        completed += 1
        print(f'{completed:02}/{len(jobs)} {code}: {asset["width"]}x{asset["height"]}, {entry["webpBytes"]//1024} KB including variants',flush=True)
ordered = {code:assets[code] for code,_ in all_jobs}
assets_file.write_text(json.dumps(ordered,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
artifact.mkdir(parents=True,exist_ok=True)
manifest_file.write_text(json.dumps([manifest[code] for code,_ in all_jobs if code in manifest],ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print(f'Exported {len(jobs)} photos; album retains {len(ordered)} entries. Sources unchanged.',flush=True)
