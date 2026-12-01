"""Measure the production opening under cold cache, CPU and network throttling."""
import argparse
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--url', default='http://127.0.0.1:4173')
parser.add_argument('--label', default='current')
parser.add_argument('--cpu', type=float, default=4)
args = parser.parse_args()
os.environ['PW_TEST_SCREENSHOT_NO_FONTS_READY'] = '1'
out = Path('artifacts/opening-performance'); out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    results = []
    for width, height, dpr in [(1440, 900, 1), (390, 844, 2)]:
        page = browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=dpr)
        session = page.context.new_cdp_session(page)
        session.send('Network.setCacheDisabled', {'cacheDisabled': True})
        session.send('Emulation.setCPUThrottlingRate', {'rate': args.cpu})
        session.send('Network.emulateNetworkConditions', {'offline': False, 'latency': 80,
            'downloadThroughput': 300000, 'uploadThroughput': 150000})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.add_init_script('''(() => {
          const data=window.__openingMetrics={frames:[],tasks:[],start:null,end:null,loaded:[]};
          new PerformanceObserver(list=>data.tasks.push(...list.getEntries().map(e=>({at:e.startTime,ms:e.duration})))).observe({type:'longtask',buffered:true});
          let last=performance.now();
          const frame=time=>{
            const intro=document.querySelector('.opening-intro');
            if(intro?.dataset.phase==='opening' && data.start===null){
              data.start=time;
              data.initialSources=[...document.images].filter(img=>img.getAttribute('src')).map(img=>img.currentSrc||img.src);
              data.nativeCurtains=intro.querySelectorAll('.intro-paper').length && [...intro.querySelectorAll('.intro-paper')].every(el=>el.getAnimations().some(animation=>animation.playState==='running'));
            }
            if(data.start!==null && !intro && data.end===null)data.end=time;
            if(data.start!==null && data.end===null)data.frames.push(time-last);
            last=time;if(time<18000)requestAnimationFrame(frame);
          };requestAnimationFrame(frame);
        })();''')
        page.goto(args.url, wait_until='domcontentloaded')
        page.locator('.intro-open').click()
        page.locator('.opening-intro').wait_for(state='detached', timeout=16000)
        page.wait_for_timeout(400)
        result = page.evaluate('''() => {
          const d=window.__openingMetrics, samples=[...d.frames].sort((a,b)=>a-b);
          return {start:d.start,end:d.end,frames:samples.length,nativeCurtains:d.nativeCurtains,initialSources:d.initialSources,
            p95:samples[Math.floor(samples.length*.95)],max:samples.at(-1),
            longTasks:d.tasks.filter(t=>t.at>=d.start&&t.at<=d.end),
            earlyImages:performance.getEntriesByType('resource').filter(r=>/\\.(webp|png)(\\?|$)/.test(r.name)&&r.startTime<d.start).map(r=>({src:r.name.split('/').at(-1),kb:Math.round(r.encodedBodySize/1024),at:Math.round(r.startTime)}))};
        }''')
        assert not errors, errors
        assert page.evaluate('document.body.style.overflow!=="hidden"')
        result.update(width=width, cpu=args.cpu)
        results.append(result)
        print(json.dumps(result), flush=True)
        page.screenshot(path=str(out / f'{args.label}-{width}.png'), timeout=10000)
        page.close()
    (out / f'{args.label}.json').write_text(json.dumps(results, indent=2), encoding='utf-8')
    browser.close()
