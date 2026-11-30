"""Production intro: native curtains, skip races, media deferral and stable layout."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:4173')
args = parser.parse_args()
with sync_playwright() as p:
    browser = p.chromium.launch()
    for width in (390, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        errors, external_fonts = [], []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda request: external_fonts.append(request.url) if 'fonts.googleapis.com' in request.url or 'fonts.gstatic.com' in request.url else None)
        page.goto(args.url, wait_until='domcontentloaded')
        intro = page.locator('.opening-intro')
        intro.wait_for()
        before = page.evaluate('document.documentElement.clientWidth')
        assert page.locator('.family-subject-frame image, .family-subject-frame img, .montage-space img, .travel-photo img').count() == 0
        assert page.locator('#opening img').evaluate_all('els=>els.every(el=>!el.getAttribute("src"))')
        page.wait_for_function('document.querySelector(".opening-intro")?.dataset.phase==="opening"')
        sample = page.evaluate('''() => {
          const curtain=document.querySelector('.intro-paper'), animation=curtain.getAnimations()[0];
          if(!animation)return null;
          const start=animation.currentTime, t=performance.now();
          // Compositor time advances despite a short occupied main thread.
          while(performance.now()-t<180){}
          return new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({
            advanced:animation.currentTime-start, same:curtain.getAnimations()[0]===animation,
            transform:getComputedStyle(curtain).transform
          }))));
        }''')
        assert sample and sample['same'] and sample['advanced'] >= 160, sample
        intro.wait_for(state='detached', timeout=5000)
        assert page.evaluate('document.documentElement.clientWidth') == before
        assert page.evaluate('document.body.style.overflow!=="hidden"')
        for selector, media in [('#couple', '.family-subject-frame img, .family-subject-frame image'), ('#opening', '.reading-image img'), ('#story', '.montage-space img')]:
            page.locator(selector).evaluate('el=>el.scrollIntoView({behavior:"instant"})')
            page.wait_for_function('(selector)=>document.querySelectorAll(selector).length>0', arg=media)
            page.wait_for_timeout(200)
        page.locator('.montage-space img').first.wait_for()
        page.wait_for_function('''() => [...document.querySelectorAll('.montage-space img')].every(img=>img.complete&&img.naturalWidth>0)''')
        assert not errors and not external_fonts, (errors, external_fonts)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(f'PASS {width}px: compositor reveal, deferred media loads on approach, stable gutter, self-hosted fonts.', flush=True)
        page.close()

    # The automatic reveal must not restart a skip already in flight.
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.add_init_script('''(() => {
      const data=window.__skipRace={scheduled:false,clicked:null,ended:null};
      const original=window.setTimeout.bind(window);
      window.setTimeout=(callback,delay,...args)=>original(()=>{
        const intro=document.querySelector('.opening-intro');
        // Click just before releasing the automatic hold timer, so both
        // reveal requests happen while the short skip is in flight.
        if(!data.scheduled&&delay>2000&&delay<=2700&&intro?.dataset.phase==='drawing'){
          data.scheduled=true;data.clicked=performance.now();intro.querySelector('button').click();
          return original(callback,40,...args);
        }
        callback(...args);
      },delay);
      new MutationObserver(()=>{
        const intro=document.querySelector('.opening-intro');
        if(data.clicked&&!intro)data.ended=performance.now();
      }).observe(document,{subtree:true,childList:true});
    })();''')
    page.goto(args.url, wait_until='domcontentloaded')
    page.locator('.opening-intro').wait_for()
    page.locator('.opening-intro').wait_for(state='detached', timeout=4500)
    race = page.evaluate('window.__skipRace')
    assert race['clicked'] and race['ended'] and race['ended'] - race['clicked'] < 900, race
    assert page.evaluate('document.body.style.overflow!=="hidden"')
    print('PASS near-deadline skip completes without an automatic restart.', flush=True)
    page.close()
    browser.close()
