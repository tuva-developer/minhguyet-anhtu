"""Exercise the unified form against an acknowledged/failing Sheet API stub."""
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path('artifacts/unified-response');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch()
    errors=[]
    for width in [320,390,768,1440]:
        context=browser.new_context(viewport={'width':width,'height':900})
        page=context.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script('''if(!localStorage.getItem('wedding-messages')) {
          localStorage.setItem('wedding-messages',JSON.stringify([{id:'legacy-note',name:'Old guest',text:'Old wish',date:'2026'}]));
          localStorage.setItem('wedding-rsvp',JSON.stringify([{name:'Old response',attendance:'no'}]));
        }''')
        requests=[]
        failing=[False]
        wishes=[{'id':'shared-note','name':'Remote guest','text':'Shared wish','date':'01/12/2026'}]
        def api(route):
            if route.request.method=='GET':
                route.fulfill(json={'ok':True,'wishes':wishes})
            else:
                data=route.request.post_data_json;requests.append(data)
                if not failing[0] and data['text'] and not any(wish['id']==data['id'] for wish in wishes):
                    wishes.insert(0, {'id':data['id'],'name':data['name'],'text':data['text'],'date':'01/12/2026'})
                route.fulfill(status=502 if failing[0] else 200,json={'ok':False,'code':'SHEET_UNAVAILABLE'} if failing[0] else {'ok':True,'id':data['id']})
        page.route('**/api/responses',api)
        page.goto('http://127.0.0.1:5173/#wishes',wait_until='networkidle')
        page.wait_for_timeout(1200)
        assert page.locator('.header-rsvp,#closing .button,.rsvp-dialog').count()==0
        assert page.locator('.pinned-note').count()==1
        assert page.locator('.pinned-note').get_by_text('Shared wish').count()==1
        assert page.locator('[data-message-id=legacy-note]').count()==0
        page.locator('#wish-name').fill('Test guest')
        page.locator('form button[type=submit]').click()
        assert not requests,'requires a ceremony when attending'
        page.locator('input[name=events][value=vu-quy]').check()
        page.locator('input[name=events][value=tan-hon]').check()
        page.locator('#wish-guests').select_option('3')
        page.locator('#wish-message').fill('Warm wishes from test guest')
        page.locator('form button[type=submit]').click()
        page.wait_for_function('JSON.parse(localStorage.getItem("wedding-response-outbox")).length===0')
        assert requests[-1]['events']==['vu-quy','tan-hon'] and requests[-1]['guests']==3
        page.locator('.pinned-note').get_by_text('Warm wishes from test guest').wait_for()
        assert page.locator('.pinned-note').count()==2
        stored=page.evaluate('JSON.parse(localStorage.getItem("wedding-messages"))')
        assert all(set(entry)<=set(['id','name','text','date']) for entry in stored)
        assert any(entry['id']=='legacy-note' for entry in stored)
        assert page.evaluate('JSON.parse(localStorage.getItem("wedding-rsvp")).some(e=>e.name==="Old response")')
        # No attendance should not require an event or create an empty note.
        page.locator('#wish-name').fill('Absent guest')
        page.locator('input[name=attendance][value=no]').check()
        assert page.locator('#wish-guests').count()==0
        page.locator('form button[type=submit]').click()
        page.wait_for_function('JSON.parse(localStorage.getItem("wedding-response-outbox")).length===0')
        assert requests[-1]['guests']==0 and requests[-1]['events']==[]
        assert page.locator('.pinned-note').count()==2
        failing[0]=True
        page.locator('#wish-name').fill('Retry guest')
        page.locator('#wish-message').fill('Retry wish')
        page.locator('form button[type=submit]').click()
        page.locator('.response-retry:not(:disabled)').wait_for()
        retry_id=requests[-1]['id']
        assert len(page.evaluate('JSON.parse(localStorage.getItem("wedding-response-outbox"))'))==1
        assert page.locator('.pinned-note').get_by_text('Retry wish').count()==0
        # Reload keeps the outbox and original ID, so retries can be deduplicated.
        page.goto('http://127.0.0.1:5173/?retry-test=1#wishes',wait_until='networkidle')
        page.wait_for_timeout(1200)
        failing[0]=False
        page.locator('.response-retry').click()
        page.wait_for_function('JSON.parse(localStorage.getItem("wedding-response-outbox")).length===0')
        assert requests[-1]['id']==retry_id
        page.locator('.pinned-note').get_by_text('Retry wish').wait_for()
        assert page.locator('.pinned-note').count()==3
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=str(out/f'{width}.png'))
        print(f'PASS {width}px: Sheet-only wishes, legacy backup preserved, no-wish RSVP, failed delivery hidden, reload/retry.',flush=True)
        context.close()
    assert not errors,errors
    browser.close()
