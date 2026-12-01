import { readEntries, writeEntries } from './storage';

function wishOnly(entry) {
  if (!entry || typeof entry.name !== 'string' || typeof entry.text !== 'string' || !entry.text.trim()) return null;
  return { id: entry.id, name: entry.name, text: entry.text, date: entry.date || '' };
}
export function normalizeWishes(entries) {
  const seen = new Set();
  return entries.map(wishOnly).filter(entry => {
    if (!entry?.id || seen.has(entry.id)) return false;
    seen.add(entry.id); return true;
  });
}
export function saveLocalResponse(entry) {
  const upsert = (key, value) => writeEntries(key, [value, ...readEntries(key).filter(item => item.id !== value.id)]);
  upsert('wedding-responses', entry);
  upsert('wedding-rsvp', { id: entry.id, name: entry.name, attendance: entry.attendance, events: entry.events, guests: entry.guests, createdAt: entry.createdAt });
  const wish = wishOnly(entry);
  if (wish) upsert('wedding-messages', wish);
}
export async function responseRequest(submission, signal) {
  const response = await fetch('/api/responses', {
    method: submission ? 'POST' : 'GET', headers: submission ? { 'Content-Type': 'application/json' } : undefined,
    body: submission ? JSON.stringify(submission) : undefined,
    signal: signal || AbortSignal.timeout(20000),
  });
  const result = await response.json();
  if (!response.ok || !result?.ok || (submission ? result.id !== submission.id : !Array.isArray(result.wishes))) {
    const error = new Error('response_failed'); error.code = result?.code; throw error;
  }
  return result;
}
