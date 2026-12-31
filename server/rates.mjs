import { dateKey } from '../src/kyiv-calendar.mjs';
import { Buffer } from 'node:buffer';
function nbuRequest(day) {
  return fetch('https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?date=' + day + '&json', {
    redirect: 'error',
    signal: AbortSignal.timeout(8500),
  });
}
const currencies = ['USD', 'EUR', 'UAH'];
const failure = () => Error('Не вдалося отримати курс НБУ за цю дату. Введіть курс вручну.');
async function rateTable(day, request) {
  const r = await request(day.replaceAll('-', ''));
  if (!r.ok) throw failure();
  const parts = [];
  let bytes = 0;
  for await (const part of r.body) {
    if ((bytes += part.byteLength) > 128 * 1024) throw failure();
    parts.push(part);
  }
  const rows = JSON.parse(Buffer.concat(parts).toString('utf8'));
  if (!Array.isArray(rows)) throw failure();
  const table = { UAH: 1 };
  for (const currency of currencies.slice(0, 2)) {
    const matches = rows.filter(
      (v) => v?.cc === currency && v.exchangedate === day.split('-').reverse().join('.'),
    );
    if (
      matches.length === 1 &&
      Number.isFinite(matches[0].rate) &&
      matches[0].rate > 0 &&
      matches[0].rate < 100000
    )
      table[currency] = matches[0].rate;
  }
  return table;
}
function createRates(request = nbuRequest, now = Date.now) {
  const cache = new Map();
  return async ({ day, from, to }) => {
    if (
      typeof day !== 'string' ||
      !/^\d{4}-\d\d-\d\d$/u.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      day > dateKey(now()) ||
      !currencies.includes(from) ||
      !currencies.includes(to) ||
      from === to
    )
      throw failure();
    try {
      if (!cache.has(day)) {
        if (cache.size >= 60) cache.delete(cache.keys().next().value);
        cache.set(day, rateTable(day, request));
      }
      const table = await cache.get(day);
      const rate = Number((table[from] / table[to]).toFixed(8));
      if (!Number.isFinite(rate) || rate <= 0) throw failure();
      return { day, from, to, rate };
    } catch {
      cache.delete(day);
      throw failure();
    }
  };
}
export const officialRate = createRates();
