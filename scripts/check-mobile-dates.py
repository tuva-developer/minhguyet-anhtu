"""Fullscreen mobile wedding cards: native touch scrolling, bottom tabs and exits."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:4173')
args = parser.parse_args()
out = Path('artifacts/mobile-date-snap'); out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    for width, height, reduced in [(320, 640, False), (320, 740, False), (390, 844, False), (430, 932, False), (390, 844, True)]:
        page = browser.new_page(viewport={'width': width, 'height': height}, is_mobile=True, has_touch=True,
                                reduced_motion='reduce' if reduced else 'no-preference')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(args.url + '/#event', wait_until='networkidle')
        nav = page.locator('.mobile-date-nav')
        ids = page.locator('.date-panel').evaluate_all('els=>els.map(el=>el.id)')
        for panel in page.locator('.date-panel').all():
            assert panel.get_attribute('data-scene-mode') == 'static'
            assert abs(panel.bounding_box()['height'] + nav.bounding_box()['height'] + 66 - height) < 2
            copy = panel.locator('.invitation-copy').bounding_box()
            hud = panel.locator('.scene-hud').bounding_box()
            assert copy['y'] + copy['height'] <= hud['y'] - 3, (width, height, copy, hud)
        session = page.context.new_cdp_session(page)

        def aligned(index):
            page.wait_for_function('(id)=>Math.abs(document.getElementById(id).getBoundingClientRect().top-66)<2', arg=ids[index])
            page.wait_for_timeout(250)
            assert nav.locator('button[aria-current]').get_attribute('aria-controls') == ids[index]
            box = nav.bounding_box()
            assert abs(box['y'] + box['height'] - height) < 2, (width, height, box, page.evaluate('({scroll:scrollY,overflow:document.body.style.overflow,nav:getComputedStyle(document.querySelector(".mobile-date-nav")).position,parent:document.querySelector(".dates-stage").getBoundingClientRect().toJSON()})'))

        def swipe(up):
            start = height * (.59 if up else .32)
            end = height * (.32 if up else .59)
            before = page.evaluate('scrollY')
            session.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': width * .62, 'y': start}]})
            for step in range(1, 13):
                session.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': width * .62, 'y': start + (end-start)*step/12}]})
                page.wait_for_timeout(16)
            moved = page.evaluate('scrollY') - before
            assert moved * (1 if up else -1) > 40, (width, height, up, moved)
            # Pause with the finger down to isolate release from native fling momentum.
            page.wait_for_timeout(250)
            session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            page.wait_for_timeout(450)
            assert abs(page.evaluate('scrollY') - before - moved) < 20

        aligned(0)
        swipe(True)
        assert page.locator('.date-panel').first.bounding_box()['y'] < 0
        nav.locator('button').nth(1).tap(); aligned(1)
        swipe(True)
        nav.locator('button').nth(2).tap(); aligned(2)
        swipe(False)
        nav.locator('button').nth(0).tap(); aligned(0)
        assert page.locator('#event .date-rsvp-link, #event .date-actions').count() == 0
        swipe(False)
        assert page.locator('.date-panel').first.bounding_box()['y'] > 150
        page.locator('#event').evaluate('el=>el.scrollIntoView({behavior:"instant"})'); aligned(0)
        nav.locator('button').nth(2).tap(); aligned(2)
        swipe(True)
        assert page.locator('#wishes').bounding_box()['y'] < height
        page.locator('.date-panel').last.locator('.hud-scroll').tap()
        page.wait_for_function('document.getElementById("wishes").getBoundingClientRect().top<80')
        page.wait_for_timeout(350)
        # Keyboard navigation still leaves this region without snap confinement.
        page.get_by_role('button', name='Về cảnh mở đầu').focus()
        page.keyboard.press('Enter')
        page.wait_for_function('scrollY<2')
        page.wait_for_timeout(150)
        page.locator('#event').evaluate('el=>el.scrollIntoView({behavior:"instant"})'); aligned(0)
        if width == 390 and not reduced:
            page.screenshot(path=str(out / '390-fullscreen.png'))
            page.set_viewport_size({'width': 768, 'height': 900}); page.wait_for_timeout(250)
            assert page.locator('.mobile-date-nav').count() == 0
            assert page.locator('.dates-stage > .scene-hud .date-tabs button').count() == 3
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(f'PASS {width}x{height}/reduced={reduced}: native swipe without snapping, tabs, boundary exits and global navigation.', flush=True)
        page.close()
    assert not errors, errors
    browser.close()
