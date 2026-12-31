export const ZONE = 'Europe/Kyiv';
const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat('uk-UA', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const timestampFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
export function dateKey(value = new Date()) {
  return dateFormat.format(new Date(value));
}
export function clock(value) {
  return timeFormat.format(new Date(value));
}
export function shiftDate(day, n) {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}
export function kyivTimestamp(day, time) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^\d{2}:\d{2}$/.test(time))
    throw Error('Перевірте дату й час.');
  const wallTime = day + 'T' + time,
    target = Date.parse(wallTime + ':00Z');
  if (!Number.isFinite(target) || new Date(target).toISOString().slice(0, 16) !== wallTime)
    throw Error('Перевірте дату й час.');
  let stamp = target;
  for (let i = 0; i < 3; i++) {
    const parts = Object.fromEntries(
      timestampFormat.formatToParts(new Date(stamp)).map((x) => [x.type, x.value]),
    );
    const observed = Date.parse(
      `${parts.year.padStart(4, '0')}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`,
    );
    if (observed === target) return new Date(stamp).toISOString();
    stamp += target - observed;
  }
  if (kyivDateTime(stamp) === wallTime) return new Date(stamp).toISOString();
  throw Error('Цей час недоступний через переведення годинника. Оберіть інший.');
}
export function kyivDateTime(value) {
  return dateKey(value) + 'T' + clock(value);
}

const legacyWallTime = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2})(\.\d{1,3})?)?$/u;
export function calendarEventInstant(value) {
  const wall = typeof value === 'string' && legacyWallTime.exec(value);
  if (!wall) return Date.parse(value);
  try {
    return (
      Date.parse(kyivTimestamp(wall[1], wall[2])) + Number((wall[3] || '0') + (wall[4] || '')) * 1000
    );
  } catch {
    return NaN;
  }
}

// Preserve the exact instant when an existing event falls in a repeated hour.
export function calendarInputTimestamp(value, previous) {
  if (!value) return '';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw Error('Перевірте дату й час.');
  const prior = calendarEventInstant(previous);
  if (Number.isFinite(prior) && kyivDateTime(prior) === value) return new Date(prior).toISOString();
  return kyivTimestamp(value.slice(0, 10), value.slice(11));
}
