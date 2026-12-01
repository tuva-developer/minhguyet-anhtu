import { publicWish, validateResponse } from '../server/response-validation.js';

export async function handleResponses(req, res, env) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const reply = (code, body) => { res.statusCode = code; res.end(JSON.stringify(body)); };
  if (!['GET', 'POST'].includes(req.method)) { res.setHeader('Allow', 'GET, POST'); return reply(405, { ok: false }); }
  // A same-origin server endpoint keeps the Apps Script key out of client JS.
  if (req.method === 'POST' && req.headers.origin) {
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { return reply(403, { ok: false }); }
    if (origin !== req.headers.host) return reply(403, { ok: false });
  }
  const url = env.GOOGLE_APPS_SCRIPT_URL;
  const secret = env.GOOGLE_APPS_SCRIPT_SECRET;
  if (!url || !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) || !secret || secret.startsWith('REPLACE_')) return reply(503, { ok: false, code: 'NOT_CONFIGURED' });
  let submission;
  if (req.method === 'POST') {
    try {
      const length = Number(req.headers['content-length'] || 0);
      if (length > 16000) return reply(413, { ok: false });
      let body = req.body;
      if (body === undefined) {
        let raw = '';
        for await (const chunk of req) { raw += chunk.toString(); if (Buffer.byteLength(raw) > 16000) return reply(413, { ok: false }); }
        body = JSON.parse(raw);
      } else if (typeof body === 'string') body = JSON.parse(body);
      if (Buffer.byteLength(JSON.stringify(body)) > 16000) return reply(413, { ok: false });
      submission = validateResponse(body);
    } catch { return reply(400, { ok: false, code: 'INVALID_RESPONSE' }); }
  }
  try {
    const response = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, redirect: 'follow',
      body: JSON.stringify({ secret, action: submission ? 'submit' : 'list', submission }),
      signal: AbortSignal.timeout(15000),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) throw new Error('sheet_unavailable');
    if (submission) {
      if (result.id !== submission.id) throw new Error('invalid_ack');
      return reply(200, { ok: true, id: submission.id });
    }
    if (!Array.isArray(result.wishes)) throw new Error('invalid_wishes');
    return reply(200, { ok: true, wishes: result.wishes.map(publicWish).filter(Boolean) });
  } catch { return reply(502, { ok: false, code: 'SHEET_UNAVAILABLE' }); }
}

export default function handler(req, res) {
  return handleResponses(req, res, process.env);
}
