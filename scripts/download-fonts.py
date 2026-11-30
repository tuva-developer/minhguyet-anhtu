"""Vendor the existing Google Fonts families and their SIL Open Font licenses."""
import hashlib
import re
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parents[1]
destination = root / 'public/fonts'
destination.mkdir(parents=True, exist_ok=True)
agent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': agent}), timeout=30) as response:
        return response.read()

css = fetch('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400..700;1,400..600&family=Lexend:wght@300..600&display=swap').decode()
faces = re.findall(r'/\* ([\w-]+) \*/\s*(@font-face\s*\{[^}]+\})', css)
faces = [(subset, face) for subset, face in faces if subset in ('vietnamese', 'latin-ext', 'latin')]

def vendor(item):
    subset, face = item
    url = re.search(r'url\((https://fonts.gstatic.com/[^)]+)\)', face).group(1)
    data = fetch(url)
    assert data[:4] == b'wOF2'
    family = re.search(r"font-family: '([^']+)'", face).group(1).lower().replace(' ', '-')
    style = re.search(r'font-style: (\w+)', face).group(1)
    name = f'{family}-{style}-{subset}-{hashlib.sha256(data).hexdigest()[:10]}.woff2'
    (destination / name).write_bytes(data)
    return f'/* {subset} */\n{face.replace(url, "/fonts/" + name)}'

with ThreadPoolExecutor(max_workers=3) as pool:
    local_faces = list(pool.map(vendor, faces))
for family in ('cormorantgaramond', 'lexend'):
    license_text = fetch(f'https://raw.githubusercontent.com/google/fonts/main/ofl/{family}/OFL.txt')
    (destination / f'{family}-OFL.txt').write_bytes(b'\n'.join(line.rstrip() for line in license_text.splitlines()) + b'\n')
(root / 'src/fonts.css').write_text('/* Self-hosted variable fonts. Licenses: public/fonts/*-OFL.txt. */\n' + '\n\n'.join(local_faces) + '\n', encoding='utf-8')
print(f'Vendored {len(local_faces)} WOFF2 subsets with licenses.')
