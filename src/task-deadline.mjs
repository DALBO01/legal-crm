// Optional exact deadlines use the office timezone, independently of Mac locale.
export const validTaskTime = (value) =>
  value === undefined ||
  value === '' ||
  (typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(value));
const kyivDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv' });
const format = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kyiv',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
export function taskDeadlineAt(task) {
  if (!/^\d{4}-\d{2}-\d{2}$/u.test(task?.due || '') || !task.dueTime || !validTaskTime(task.dueTime))
    return null;
  const [year, month, day, hour, minute] = (task.due + '-' + task.dueTime.replace(':', '-'))
      .split('-')
      .map(Number),
    wanted = Date.UTC(year, month - 1, day, hour, minute);
  let time = wanted;
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(format.formatToParts(new Date(time)).map((x) => [x.type, x.value])),
      local = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute),
      adjust = wanted - local;
    time += adjust;
    if (!adjust) break;
  }
  const p = Object.fromEntries(format.formatToParts(new Date(time)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}` === task.due && `${p.hour}:${p.minute}` === task.dueTime
    ? time
    : null;
}
export function taskIsOverdue(task, { today = kyivDay.format(new Date()), now = Date.now() } = {}) {
  if (task.status === 'Виконано' || !task.due) return false;
  if (task.due !== today) return task.due < today;
  const exact = taskDeadlineAt(task);
  return exact !== null && exact < now;
}
export function compareTasks(a, b, { today = kyivDay.format(new Date()), now = Date.now() } = {}) {
  const done = (t) => Number(t.status === 'Виконано'),
    group = (t) => (taskIsOverdue(t, { today, now }) ? 0 : t.due === today ? 1 : 2),
    priority = (t) => ({ Терміновий: 2, Високий: 1 })[t.priority] || 0;
  return (
    done(a) - done(b) ||
    group(a) - group(b) ||
    String(a.due || '9999').localeCompare(String(b.due || '9999')) ||
    priority(b) - priority(a) ||
    String(a.dueTime || '23:59').localeCompare(String(b.dueTime || '23:59')) ||
    String(a.createdAt || '').localeCompare(String(b.createdAt || '')) ||
    String(a.id || '').localeCompare(String(b.id || ''))
  );
}
