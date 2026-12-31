import { taskDeadlineAt, taskIsOverdue } from './task-deadline.mjs';
import { calendarEventInstant } from './kyiv-calendar.mjs';
// All inputs are the already permission-filtered CRM snapshot. No server calls.
const hour = 3600000,
  day = 24 * hour;
const kyivDay = (x) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(x));
const opaque = (text) => {
  let h = 2166136261;
  for (const c of String(text)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};
export const notificationActorKey = (id) => 'crm-notifications-v1:' + opaque(id);
export function currentNotifications(state, now = Date.now()) {
  if (!state?.actor) return [];
  const actor = state.actor,
    reception = actor.role === 'reception',
    users = state.users || [],
    matters = state.matters || [],
    name = (id) =>
      id === 'unassigned' ? 'Адвоката не визначено' : users.find((u) => u.id === id)?.name || 'Адвокат',
    items = [];
  for (const table of ['hearings', 'meetings'])
    for (const event of state[table] || []) {
      const hearing = table === 'hearings',
        mine =
          reception ||
          (hearing
            ? event.advocateId === actor.id ||
              matters.some((m) => m.id === event.matterId && m.memberIds?.includes(actor.id))
            : event.participantIds?.includes(actor.id) || event.creatorId === actor.id);
      if (!mine) continue;
      const start = calendarEventInstant(event.start),
        end = calendarEventInstant(event.end) || start + (hearing ? 30 : 15) * 60000,
        delta = start - now;
      if (!Number.isFinite(start) || end <= now || delta > day) continue;
      const level = delta <= 15 * 60000 ? 3 : delta <= hour ? 2 : 1,
        phase = delta <= 0 ? 'ongoing' : delta <= 15 * 60000 ? '15m' : delta <= hour ? 'hour' : 'day';
      const title = hearing
        ? reception || event.restricted
          ? 'Засідання · ' + name(event.advocateId)
          : matters.find((m) => m.id === event.matterId)?.title || 'Судове засідання'
        : reception || event.restricted
          ? 'Зустріч · ' + (event.room || 'Офіс')
          : event.title || 'Зустріч';
      const detail = hearing
        ? name(event.advocateId) + (reception ? '' : event.court ? ' · ' + event.court : '')
        : event.room || 'Офіс';
      items.push({
        key: opaque([actor.id, table, event.id, event.start, phase].join('|')),
        id: event.id,
        table,
        kind: hearing ? 'Засідання' : 'Зустріч',
        title,
        detail,
        at: event.start,
        expiresAt: end,
        level,
        label:
          phase === 'ongoing'
            ? 'Триває зараз'
            : phase === '15m'
              ? 'Незабаром'
              : phase === 'hour'
                ? 'Протягом години'
                : 'Протягом доби',
        sort: start,
      });
    }
  if (!reception) {
    const today = kyivDay(now),
      tomorrow = kyivDay(Date.parse(today + 'T12:00:00Z') + day);
    for (const task of state.tasks || []) {
      if (
        task.assigneeId !== actor.id ||
        task.status === 'Виконано' ||
        !/^\d{4}-\d{2}-\d{2}$/u.test(task.due || '') ||
        task.due > tomorrow
      )
        continue;
      const exact = taskDeadlineAt(task),
        delta = exact === null ? null : exact - now,
        late = taskIsOverdue(task, { today, now }),
        due = task.due === today,
        level =
          late || (delta !== null && delta <= 15 * 60000) || (due && task.priority === 'Терміновий')
            ? 3
            : due
              ? 2
              : 1,
        phase = late
          ? 'overdue'
          : delta !== null && delta <= 15 * 60000
            ? '15m'
            : delta !== null && delta <= hour
              ? 'hour'
              : due
                ? 'today'
                : 'tomorrow';
      items.push({
        key: opaque(
          [actor.id, 'tasks', task.id, task.due, task.dueTime || '', phase, task.priority || ''].join(
            '|',
          ),
        ),
        id: task.id,
        table: 'tasks',
        kind: 'Завдання',
        title: task.title,
        detail: matters.find((m) => m.id === task.matterId)?.title || 'Особисте завдання',
        at: task.due,
        expiresAt: now + day,
        level,
        label:
          (late
            ? 'Строк минув'
            : phase === '15m'
              ? 'До строку менше 15 хв'
              : phase === 'hour'
                ? 'Строк протягом години'
                : due
                  ? 'На сьогодні'
                  : 'На завтра') + (task.dueTime ? ' · ' + task.dueTime : ''),
        sort: exact ?? Date.parse(task.due + 'T12:00:00Z'),
      });
    }
  }
  return items.sort((a, b) => b.level - a.level || a.sort - b.sort || a.key.localeCompare(b.key));
}
export function pruneDismissals(dismissed, items, now = Date.now()) {
  const active = new Set(items.map((i) => i.key));
  return Object.fromEntries(
    Object.entries(dismissed || {})
      .filter(
        ([key, value]) =>
          /^[a-z0-9]{1,12}$/u.test(key) && active.has(key) && Number.isFinite(value) && value > now,
      )
      .slice(-1000),
  );
}
export function notificationSummary(items) {
  return { count: items.length, level: items.reduce((n, item) => Math.max(n, item.level), 0) };
}
