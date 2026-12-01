"""Invitation copy fades in only when its card is actually shown."""
import argparse
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:5173')
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch()
    errors = []
    for width, reduced in [(1440,False),(390,False),(390,True),(1440,True)]:
        animated = width > 700 and not reduced
        page = browser.new_page(viewport={'width':width,'height':900}, reduced_motion='reduce' if reduced else 'no-preference')
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.goto(args.url+'/#opening',wait_until='networkidle')
        page.wait_for_timeout(1200)
        page.evaluate('''() => {
          window.revealSamples=[];
          window.recordReveals=true;
          const sample=()=>{
            if(!window.recordReveals)return;
            window.revealSamples.push([...document.querySelectorAll('.invitation-copy')].map(el=>({
              state:el.dataset.enterState,
              opacity:[...el.children].map(child=>+getComputedStyle(child).opacity)
            })));
            requestAnimationFrame(sample);
          }; requestAnimationFrame(sample);
        }''')
        for index in range(3):
            if width<=700 or reduced:
                page.locator('.date-panel').nth(index).evaluate('el=>el.scrollIntoView({behavior:"instant"})')
            else:
                page.locator('#event').evaluate('(el,p)=>scrollTo({top:el.getBoundingClientRect().top+scrollY+(el.offsetHeight-innerHeight)*p,behavior:"instant"})',(index+.5)/3)
            page.wait_for_timeout(1300)
            copy = page.locator('.invitation-copy').nth(index)
            assert copy.get_attribute('data-enter-state') == 'complete'
            assert copy.evaluate('el=>[...el.children].every(child=>+getComputedStyle(child).opacity>.99)')
            if animated:
                # Future cards must not finish their text animation under the active card.
                for pending in range(index+1,3):
                    assert page.locator('.invitation-copy').nth(pending).get_attribute('data-enter-state') == 'pending'
        samples=page.evaluate('()=>{window.recordReveals=false;return window.revealSamples}')
        if animated:
            for index in range(3):
                frames=[frame[index]['opacity'] for frame in samples]
                assert any(0<v[0]<1 for v in frames),(width,index,'missing fade')
                assert any(v[0]>v[3]+.05 for v in frames),(width,index,'missing stagger')
        else:
            assert all(all(value==1 for value in copy['opacity']) for frame in samples for copy in frame)
        page.locator('.date-panel').first.evaluate('el=>el.scrollIntoView({behavior:"instant"})')
        page.wait_for_timeout(80)
        assert page.locator('.invitation-copy').first.get_attribute('data-enter-state') == 'complete'
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        print(f'PASS {width}px reduced={reduced}: {"staggered desktop reveals" if animated else "static cards"}, readable copy and reverse scroll.',flush=True)
        page.close()
    assert not errors,errors
    browser.close()
