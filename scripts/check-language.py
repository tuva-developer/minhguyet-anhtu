"""Check the invitation language, responsive controls, and RSVP state."""
import argparse
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright
from browser_helpers import open_invitation

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:5173')
args = parser.parse_args()


def reply(route):
    if route.request.method == 'POST':
        entry = route.request.post_data_json
        assert entry['attendance'] == 'yes' and entry['events'] == ['vu-quy']
        assert entry['text'] == 'Best wishes!'
        route.fulfill(json={'ok': True, 'id': entry['id']})
    else:
        route.fulfill(json={'ok': True, 'wishes': [
            {'id': 'existing', 'name': 'Mai', 'text': 'Chúc mừng hai bạn!'},
        ]})


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    for width, height in [(320, 740), (390, 844), (901, 768), (1440, 900)]:
        mobile = width <= 700
        page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=mobile, is_mobile=mobile)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.route('**/api/responses', reply)
        page.goto(args.url)
        html = page.locator('html')
        expect(html).to_have_attribute('lang', 'vi')
        expect(page.locator('.opening-intro')).to_be_focused()
        expect(page.locator('.opening-intro .language-switch')).to_have_count(0)
        page.keyboard.press('Tab')
        expect(page.locator('.intro-open')).to_be_focused()
        page.keyboard.press('Tab')
        expect(page.locator('.intro-open')).to_be_focused()
        open_invitation(page)
        switch = page.locator('.masthead .language-switch')
        english = switch.get_by_role('button', name='English')
        vietnamese = switch.get_by_role('button', name='Tiếng Việt')
        expect(vietnamese).to_have_attribute('aria-pressed', 'true')
        english.focus()
        page.keyboard.press('Enter')
        expect(english).to_have_attribute('aria-pressed', 'true')
        expect(html).to_have_attribute('lang', 'en')
        assert urlsplit(page.url).path == '/en'
        assert page.evaluate("""() => {
          const header = document.querySelector('.masthead').getBoundingClientRect();
          const actions = document.querySelector('.header-actions').getBoundingClientRect();
          return actions.right <= header.right && document.documentElement.scrollWidth <= innerWidth;
        }""")

        if mobile:
            page.get_by_role('button', name='Open menu').click()
            contents = page.get_by_role('dialog', name='Contents')
            expect(contents.get_by_role('button', name='A portrait of love')).to_be_visible()
            contents.get_by_role('button', name='Close', exact=True).click()
            contents.wait_for(state='detached')
            assert page.locator('.mobile-date-nav').evaluate("""el => Array.from(el.children).every(button =>
              button.scrollWidth <= button.clientWidth + 1)""")
        else:
            expect(page.locator('.desktop-contents').get_by_text('A portrait of love')).to_be_visible()

        expect(page.locator('#event-bao-hy h2')).to_have_text('Wedding Reception')
        expect(page.locator('#event-bao-hy .invitation-weekday')).to_have_text('Saturday')
        reception_maps = page.locator('#event-tan-hon .invitation-map')
        expect(reception_maps).to_have_count(2)
        expect(reception_maps.first).to_have_text('Hamlet 6B, Lộc Tấn Commune, Đồng Nai Province')
        map_links = reception_maps.evaluate_all('(links) => links.map(link => link.href)')
        letter = page.locator('.reading-content .reading-paragraph')
        expect(letter).to_have_count(4)
        expect(letter.nth(0)).to_contain_text('we became a couple in 2019')
        expect(letter.nth(1)).to_contain_text('Bánh Bao brought us together again')
        expect(letter.nth(2)).to_contain_text('After seven years')
        expect(page.locator('.colophon')).to_contain_text('Thank you')
        expect(page.locator('.wish-read-button')).to_contain_text('Chúc mừng hai bạn!')
        page.locator('#wish-name').fill('Guest')
        page.locator('#wish-message').fill('Best wishes!')
        page.locator('.response-events input').first.check()

        vietnamese.click()
        expect(vietnamese).to_have_attribute('aria-pressed', 'true')
        expect(html).to_have_attribute('lang', 'vi')
        assert urlsplit(page.url).path == '/'
        expect(reception_maps.first).to_have_text('Ấp 6B, Xã Lộc Tấn, Tỉnh Đồng Nai')
        assert reception_maps.evaluate_all('(links) => links.map(link => link.href)') == map_links
        expect(letter).to_have_count(4)
        expect(letter.nth(0)).to_contain_text('Đại học Khoa học Tự Nhiên HCM')
        expect(letter.nth(1)).to_contain_text('Bánh Bao là sợi dây')
        expect(letter.nth(2)).to_contain_text('Hôm nay, chúng mình là người một nhà.')
        expect(page.locator('#wish-name')).to_have_value('Guest')
        expect(page.locator('#wish-message')).to_have_value('Best wishes!')
        expect(page.locator('.response-events input').first).to_be_checked()
        english.click()
        page.get_by_role('button', name='Send your response').click()
        expect(page.locator('.form-status')).to_have_text('We received your response. Thank you!')
        page.reload()
        expect(html).to_have_attribute('lang', 'en')
        expect(page.get_by_role('button', name='Open the invitation', exact=True)).to_be_visible()
        expect(page.locator('.intro-title')).to_contain_text('One thread of fate,')
        expect(page.locator('.opening-intro .language-switch')).to_have_count(0)
        assert not errors, errors
        page.close()
        print(f'PASS {width}px: language switch, navigation, RSVP draft/submission and reload.', flush=True)

    for path, saved_language in [('/en', None), ('/en/', 'vi')]:
        page = browser.new_page(reduced_motion='reduce')
        if saved_language:
            page.add_init_script("localStorage.setItem('wedding-language', 'vi')")
        response = page.goto(f"{args.url.rstrip('/')}{path}?from=invite#wishes")
        assert response.ok
        expect(page.locator('html')).to_have_attribute('lang', 'en')
        expect(page.locator('#wish-name')).to_have_attribute('placeholder', 'Your name')
        page.locator('.masthead .language-switch').get_by_role('button', name='Tiếng Việt').click()
        url = urlsplit(page.url)
        assert (url.path, url.query, url.fragment) == ('/', 'from=invite', 'wishes')
        page.close()
    print('PASS direct English links, including trailing slash and a saved Vietnamese preference.', flush=True)
