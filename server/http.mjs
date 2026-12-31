import { timingSafeEqual } from 'node:crypto';
import { operate } from './service.mjs';
import { problem } from './store.mjs';

const json = (value, status = 200) =>
  Response.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
const bytes = new TextEncoder();
export function accounts(raw) {
  let users;
  try {
    users = JSON.parse(raw);
  } catch {}
  const entries =
    users && typeof users === 'object' && !Array.isArray(users) ? Object.entries(users) : [];
  const tokens = new Set(entries.map(([, token]) => token));
  if (
    !entries.length ||
    entries.length !== tokens.size ||
    !entries.some(([id]) => id === 'owner') ||
    entries.some(
      ([id, value]) =>
        !/^[-\w]{1,80}$/.test(id) || typeof value !== 'string' || !/^[-a-zA-Z0-9_]{43,128}$/.test(value),
    )
  )
    throw problem(503, 'Перевірте CRM_ACCESS.');
  return (request) => {
    const input = bytes.encode(request.headers.get('authorization') || '');
    let found;
    for (const [id, token] of entries) {
      const expected = bytes.encode('Bearer ' + token);
      if (input.length === expected.length && timingSafeEqual(input, expected)) found = id;
    }
    if (!found) throw problem(401, 'Введіть чинний ключ доступу.', 'AUTH');
    return found;
  };
}

async function readJSON(request) {
  const reader = request.body?.getReader();
  if (!reader) throw problem(400, 'Порожній запит.');
  const decoder = new TextDecoder();
  let size = 0,
    text = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 1500000) {
      await reader.cancel();
      throw problem(413, 'Завеликий запит.');
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    const input = JSON.parse(text + decoder.decode());
    if (input && typeof input.method === 'string') return input;
  } catch {}
  throw problem(400, 'Невірний формат запиту.');
}

export async function route(request, { store, authenticate, asset, origin }) {
  try {
    const url = new URL(request.url);
    if (url.pathname !== '/api') {
      if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
      const response = await asset(request);
      const headers = new Headers(response.headers);
      headers.set('X-Frame-Options', 'DENY');
      headers.set('Referrer-Policy', 'no-referrer');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
      headers.set('Cache-Control', 'no-cache');
      return new Response(response.body, { status: response.status, headers });
    }
    if (request.method !== 'POST') throw problem(405, 'Потрібен POST.');
    const from = request.headers.get('origin');
    if (from && from !== (origin || url.origin)) throw problem(403, 'Інше джерело запиту.');
    if (request.headers.get('content-type')?.split(';')[0] !== 'application/json')
      throw problem(415, 'Потрібен JSON.');
    const actor = authenticate(request);
    const result = await operate(store, actor, await readJSON(request));
    return json(result);
  } catch (e) {
    if (e.status && e.code)
      return json({ error: e.message, code: e.code, details: e.details }, e.status);
    return json({ error: 'Помилка сервера. Перевірте налаштування бази та модуля збереження.' }, 500);
  }
}
