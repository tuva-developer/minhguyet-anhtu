"""Check the merged album ending, number-only captions and gallery controls on dev."""
import argparse
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:5173')
parser.add_argument('--variants-only', action='store_true')
args = parser.parse_args()
out = Path('artifacts/album-ending')
out.mkdir(parents=True, exist_ok=True)

def seek(page, fraction):
    page.locator('.reel-film').evaluate('(el,p)=>scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.offsetHeight-innerHeight)*p,behavior:"instant"})', fraction)
    page.wait_for_timeout(700)

with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    for width, height, reduced in ([] if args.variants_only else [(320,740,False),(390,844,False),(768,1024,False),(1440,900,False),(1280,600,False),(390,844,True),(1440,900,True)]):
        page = browser.new_page(viewport={'width':width,'height':height}, has_touch=width <= 700, is_mobile=width <= 700, reduced_motion='reduce' if reduced else 'no-preference')
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(args.url+'/#story',wait_until='networkidle')
        page.wait_for_timeout(1200)
        assert page.locator('.wave-film').count() == 0
        assert page.locator('#promise').count() == 1
        assert page.locator('#story #promise').count() == 1
        assert page.locator('#story').evaluate('el=>el.closest(".story-flow").nextElementSibling.id') == 'event'
        if width > 700 and not reduced:
            seek(page,.53)
        for text in page.locator('.reel-photo-caption').all_text_contents():
            assert re.fullmatch(r'\d+',text.strip()), text
        page.locator('.reel-contact-toggle').click()
        page.locator('#contact-sheet').wait_for()
        while page.locator('.load-more button').count():
            page.locator('.load-more button').click()
        assert page.locator('.album-card').count() == 40
        assert all(re.fullmatch(r'\d+',text.strip()) for text in page.locator('.album-caption').all_text_contents())
        page.locator('.album-photo-button').last.click()
        page.get_by_role('dialog').wait_for(state='visible')
        assert page.locator('.photo-caption > span').count() == 0
        assert page.locator('.photo-caption > small').inner_text() == '40 / 40'
        page.keyboard.press('ArrowRight')
        page.wait_for_timeout(600)
        assert page.locator('.photo-caption > small').inner_text() == '1 / 40'
        page.locator('.slideshow-button').click()
        page.wait_for_timeout(3700)
        assert page.locator('.photo-caption > small').inner_text() == '2 / 40'
        page.keyboard.press('Escape')
        page.get_by_role('dialog').wait_for(state='detached')
        page.locator('.contact-close').click()
        page.wait_for_timeout(1200)
        if width > 700 and not reduced:
            seek(page,.98)
        else:
            page.locator('#promise').evaluate('el=>el.scrollIntoView({behavior:"instant",block:"center"})')
            page.wait_for_timeout(1100)
        assert page.locator('#promise').get_attribute('inert') is None
        assert page.locator('#promise').evaluate('el=>+getComputedStyle(el).opacity') > .99
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=str(out/f'{width}-reduced-{reduced}.png'))
        assert page.locator('.album-conclusion button').count() == 0
        page.locator('.montage-stage .scene-hud .hud-scroll').focus()
        page.keyboard.press('Enter')
        page.wait_for_timeout(1400)
        assert page.locator('#event').bounding_box()['y'] < 100
        if width > 700 and not reduced:
            seek(page,.53)
            assert page.locator('#promise').get_attribute('inert') is not None
            assert page.locator('.montage-stage').get_attribute('data-phase') == 'grid'
        page.close()
        print(f'PASS {width}px reduced={reduced}: merged ending, all 40 numbered photos, viewer, slideshow, calendar and reverse scroll.',flush=True)

    # Counts must not leave duplicate preview photos or orphan the calendar.
    for count in [0,1,2]:
        for width in [390,1440]:
            page = browser.new_page(viewport={'width':width,'height':900})
            page.on('pageerror',lambda e: errors.append(str(e)))
            def replace(route):
                response = route.fetch()
                source = response.text().replace('  photos,','  photos: photos.slice(0, '+str(count)+'),')
                route.fulfill(response=response,body=source)
            page.route('**/src/data/site.js*',replace)
            page.goto(args.url+'/#promise',wait_until='networkidle')
            page.wait_for_timeout(1400)
            assert page.locator('#promise').count() == 1
            ids = page.locator('.montage-tile').evaluate_all('els=>els.map(el=>el.dataset.photoId)')
            assert len(ids) == len(set(ids))
            assert len(ids) == (max(1,count-1) if width<=700 and count else count)
            assert page.locator('#promise').get_attribute('inert') is None
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            page.locator('.montage-stage .scene-hud .hud-scroll' if count else '.cinema-quick-date').click()
            page.wait_for_timeout(1400)
            assert page.locator('#event').bounding_box()['y'] < 100
            page.close()
            print(f'PASS {count} photos at {width}px: ending and calendar remain available.',flush=True)
    assert not errors, errors
    browser.close()
