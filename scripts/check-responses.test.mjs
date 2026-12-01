import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import handler from '../api/responses.js';

const submission = { id: '12345678-1234-1234-1234-123456789abc', name: '=Test guest', attendance: 'yes', guests: 2, events: ['vu-quy', 'tan-hon'], text: '+Test wish' };

function scriptRuntime() {
  const rows = [];
  let locked = false;
  const sheet = {
    getLastRow: () => rows.length,
    appendRow: row => rows.push(row), setFrozenRows() {},
    getRange(row, col, count, width) {
      return {
        getValues: () => rows.slice(row-1,row-1+count).map(r => r.slice(col-1,col-1+width)),
        createTextFinder: id => ({ matchEntireCell: () => ({ findNext: () => rows.slice(1).find(r => r[0] === id) || null }) }),
      };
    },
  };
  const sandbox = {
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => 'test-secret' }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() { locked = true; }, hasLock: () => locked, releaseLock() { locked = false; } }) },
    Utilities: { formatDate: () => '01/12/2026' },
  };
  vm.createContext(sandbox);
  vm.runInContext("const SPREADSHEET_ID = 'another-tab-id';", sandbox);
  vm.runInContext(readFileSync(new URL('../google-apps-script/Code.gs', import.meta.url),'utf8'), sandbox);
  return { rows, send: body => JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify(body) } }).text), locked: () => locked };
}

test('Apps Script: retries produce one row; public listing excludes attendance and empty/hidden wishes', () => {
  const script = scriptRuntime();
  assert.equal(script.send({ secret: 'wrong', action: 'submit', submission }).ok, false);
  assert.equal(script.rows.length, 0);
  for (let i=0;i<2;i++) assert.equal(script.send({ secret:'test-secret', action:'submit', submission }).id, submission.id);
  assert.equal(script.rows.length, 2); // header + one submission
  assert.equal(script.rows[1][2], "'=Test guest");
  assert.equal(script.rows[1][6], "'+Test wish");
  assert.equal(script.locked(), false);
  const wishes = script.send({ secret:'test-secret', action:'list' }).wishes;
  assert.deepEqual(Object.keys(wishes[0]).sort(), ['date','id','name','text']);
  const empty = { ...submission, id:'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', attendance:'no', guests:0, events:[], text:'' };
  assert.equal(script.send({ secret:'test-secret', action:'submit', submission:empty }).ok, true);
  assert.equal(script.send({ secret:'test-secret', action:'list' }).wishes.length, 1);
  script.rows[1][7] = false;
  assert.equal(script.send({ secret:'test-secret', action:'list' }).wishes.length, 0);
});

test('API: validates input, waits for matching acknowledgment, strips private fields, reports outages', async () => {
  const oldFetch = globalThis.fetch;
  const oldUrl = process.env.GOOGLE_APPS_SCRIPT_URL, oldSecret = process.env.GOOGLE_APPS_SCRIPT_SECRET;
  process.env.GOOGLE_APPS_SCRIPT_URL='https://script.google.com/macros/s/test-deployment/exec';
  process.env.GOOGLE_APPS_SCRIPT_SECRET='test-secret';
  const request = async (method,body,origin='https://wedding.test') => {
    const res = { headers:{}, setHeader(k,v) { this.headers[k]=v; }, end(text) { this.data=JSON.parse(text); } };
    await handler({ method, body, headers:{ host:'wedding.test', origin } },res);
    return res;
  };
  try {
    let calls=0;
    globalThis.fetch=async(url, options)=>{
      calls++;
      const body=JSON.parse(options.body);
      assert.equal(body.secret,'test-secret');
      return { ok:true, json:async()=>body.action==='submit' ? {ok:true,id:body.submission.id} : {ok:true,wishes:[{...submission,date:'01/12/2026'}]} };
    };
    assert.equal((await request('POST',{...submission,guests:0})).statusCode,400);
    assert.equal((await request('POST',submission,'https://other.test')).statusCode,403);
    assert.equal(calls,0);
    assert.equal((await request('POST',submission)).data.id,submission.id);
    const list=await request('GET');
    assert.deepEqual(Object.keys(list.data.wishes[0]).sort(),['date','id','name','text']);
    globalThis.fetch=async()=>({ok:true,json:async()=>({ok:true,id:'wrong-id'})});
    assert.equal((await request('POST',submission)).statusCode,502);
    globalThis.fetch=async()=>{throw new Error('offline');};
    assert.equal((await request('POST',submission)).statusCode,502);
    delete process.env.GOOGLE_APPS_SCRIPT_SECRET;
    assert.equal((await request('POST',submission)).data.code,'NOT_CONFIGURED');
  } finally {
    globalThis.fetch=oldFetch;
    if(oldUrl===undefined) delete process.env.GOOGLE_APPS_SCRIPT_URL; else process.env.GOOGLE_APPS_SCRIPT_URL=oldUrl;
    if(oldSecret===undefined) delete process.env.GOOGLE_APPS_SCRIPT_SECRET; else process.env.GOOGLE_APPS_SCRIPT_SECRET=oldSecret;
  }
});
