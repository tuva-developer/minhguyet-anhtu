export const EVENT_IDS = ['vu-quy', 'tan-hon', 'bao-hy'];
export function validateResponse(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('invalid');
  const { id, name, attendance, guests, events, text = '' } = input;
  if (typeof id !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(id)) throw new Error('id');
  if (typeof name !== 'string' || !name.trim() || name.length > 80) throw new Error('name');
  if (!['yes', 'no'].includes(attendance)) throw new Error('attendance');
  if (typeof text !== 'string' || text.length > 1000) throw new Error('text');
  if (!Array.isArray(events) || events.length > 3 || events.some(id => !EVENT_IDS.includes(id))) throw new Error('events');
  if (!Number.isInteger(guests) || (attendance === 'yes' ? guests < 1 || guests > 10 || !events.length : guests !== 0 || events.length !== 0)) throw new Error('guests');
  return { id, name: name.trim(), attendance, guests, events: [...new Set(events)], text: text.trim() };
}

// Explicitly whitelist public fields; attendance and guest counts stay private.
export function publicWish(input) {
  if (!input || typeof input.id !== 'string' || typeof input.name !== 'string' || typeof input.text !== 'string' || !input.text.trim()) return null;
  return { id: input.id.slice(0,80), name: input.name.slice(0,80), text: input.text.slice(0,1000), date: typeof input.date === 'string' ? input.date.slice(0,40) : '' };
}
