"""Regression: wheel/touch scrolling must never detach the letter from its mount."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:4173')
args = parser.parse_args()
out = Path('artifacts/letter-scroll')
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    for width, height, reduced in [(320,740,False),(390,844,False),(768,1024,False),(1440,900,False),(1280,600,False),(390,844,True),(1440,900,True)]:
        page = browser.new_page(viewport={'width': width, 'height': height}, is_mobile=width <= 700, has_touch=width <= 700, reduced_motion='reduce' if reduced else 'no-preference')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + '/#opening', wait_until='networkidle')
        page.locator('#opening').evaluate('el=>el.scrollIntoView({behavior:"instant"})')
        page.wait_for_timeout(1200)
        page.locator('.reading-photo-window img').first.evaluate('el=>el.decode()')
        assert page.locator('.travel-photo').count() == 0
        assert page.locator('.reading-image').get_attribute('data-enter-state') == 'complete'
        page.evaluate('''() => {
          window.letterSamples=[]; window.recordLetter=true;
          const sample=()=>{
            if(!window.recordLetter)return;
            const image=document.querySelector('.reading-photo-window img').getBoundingClientRect();
            const mount=document.querySelector('.reading-photo-window').getBoundingClientRect();
            const phase=document.querySelector('.story-flow').dataset.letterTransfer||'reading';
            window.letterSamples.push({gap:image.y-mount.y,top:image.y+scrollY,width:image.width,height:image.height,phase});
            requestAnimationFrame(sample);
          }; requestAnimationFrame(sample);
        }''')
        page.mouse.move(width * .45, height * .5)
        for delta in [100, 160, -90, 240, -160, 120, -250]:
            page.mouse.wheel(0, delta)
            page.wait_for_timeout(90)
        if width <= 700:
            cdp = page.context.new_cdp_session(page)
            for direction in [-1, 1]:
                y = height * (.65 if direction == -1 else .35)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': width*.5, 'y': y}]})
                for step in range(1, 8):
                    cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': width*.5, 'y': y+direction*step*height*.035}]})
                    page.wait_for_timeout(16)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                page.wait_for_timeout(200)
        samples = page.evaluate('()=>{window.recordLetter=false;return window.letterSamples}')
        assert len(samples) > 10
        assert max(abs(s['gap']) for s in samples) < .6, (width, samples)
        reading = [s for s in samples if s['phase'] == 'reading']
        assert len(reading) > 3
        for key in ['top', 'width', 'height']:
            assert max(s[key] for s in reading)-min(s[key] for s in reading) < 1, (width, key)
        page.locator('#opening').evaluate('el=>el.scrollIntoView({behavior:"instant"})')
        page.wait_for_timeout(100)
        assert page.locator('.reading-image').evaluate('el=>getComputedStyle(el).transform==="none"&&+getComputedStyle(el).opacity>.99')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=str(out / f'{width}-reduced-{reduced}.png'))
        if width > 700 and not reduced:
            root = page.locator('.story-flow')
            geometry = root.evaluate('el=>({start:+el.dataset.letterTransferStart,end:+el.dataset.letterTransferEnd})')
            centers = []
            mounts = []
            for fraction in [0,.15,.35,.6,.85,.99]:
                page.evaluate('y=>scrollTo({top:y,behavior:"instant"})', geometry['start']+(geometry['end']-geometry['start'])*fraction)
                page.wait_for_timeout(80)
                box = page.locator('.reading-photo-window').bounding_box()
                centers.append(box['y']+box['height']/2)
                mounts.append(page.locator('.reading-image').evaluate('el=>{const r=el.getBoundingClientRect();return {top:r.top+scrollY,width:r.width,height:r.height,transform:getComputedStyle(el).transform}}'))
            assert all(a <= b+1 for a,b in zip(centers,centers[1:])), (width,centers)
            assert all(m['transform']=='none' for m in mounts)
            for key in ['top','width','height']:
                assert max(m[key] for m in mounts)-min(m[key] for m in mounts)<1,(width,key,mounts)
            # Native scroll offsets round to device pixels; stay on each side.
            for offset in [-1,1,-1,1]:
                page.evaluate('y=>scrollTo({top:y,behavior:"instant"})',geometry['end']+offset)
                page.wait_for_timeout(600)
                if offset < 0:
                    image=page.locator('.reading-photo-window').bounding_box()
                    tile=page.locator('.montage-tile').first.bounding_box()
                    assert max(abs(image[k]-tile[k]) for k in ['x','y','width','height'])<2, (width,image,tile)
                    assert page.locator('.montage-tile').first.evaluate('el=>getComputedStyle(el).visibility==="hidden"')
                else:
                    assert page.locator('.reading-photo-window').evaluate('el=>getComputedStyle(el).visibility==="hidden"')
                    assert page.locator('.montage-tile').first.evaluate('el=>getComputedStyle(el).visibility==="visible"')
            for fraction in [.05, .53, .95, .53]:
                page.locator('.reel-film').evaluate('(el,p)=>scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.offsetHeight-innerHeight)*p,behavior:"instant"})', fraction)
                page.wait_for_timeout(600)
            assert page.locator('.montage-stage').get_attribute('data-phase') == 'grid'
            page.locator('.montage-tile .reel-photo-button').first.click()
        elif width <= 700:
            page.locator('.mobile-album-tile .reel-photo-button').first.click()
        else:
            page.locator('.montage-tile .reel-photo-button').first.click()
        page.get_by_role('dialog').wait_for(state='visible')
        page.keyboard.press('Escape')
        page.get_by_role('dialog').wait_for(state='detached')
        page.close()
        print(f'PASS {width}px reduced={reduced}: image stays registered through forward/reverse scrolling; album and lightbox work.', flush=True)
    assert not errors, errors
    browser.close()
