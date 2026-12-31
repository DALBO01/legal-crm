import { taskIsOverdue } from './task-deadline.mjs';

// Operates only on the already permission-filtered workspace snapshot.
const dayKey = (value, timeZone) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return ['year', 'month', 'day'].map((type) => parts.find((p) => p.type === type).value).join('-');
};
export function prioritizeDashboardMatters(
  snapshot,
  { now = new Date(), timeZone = 'Europe/Kyiv', visible } = {},
) {
  const timestamp = new Date(now).getTime(),
    today = dayKey(timestamp, timeZone);
  const horizon = new Date(today + 'T12:00:00Z');
  horizon.setUTCDate(horizon.getUTCDate() + 7);
  const lastDay = horizon.toISOString().slice(0, 10),
    actor = snapshot.actor?.id;
  const rows = (snapshot.matters || []).filter(
    (m) => (visible ? visible.has(m.id) : m.memberIds?.includes(actor)) && m.status !== 'Закрита',
  );
  const byId = new Map(rows.map((m) => [m.id, []]));
  for (const task of snapshot.tasks || []) {
    if (
      !byId.has(task.matterId) ||
      task.status === 'Виконано' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(task.due || '') ||
      task.due > lastDay
    )
      continue;
    const overdue = taskIsOverdue(task, { today, now: timestamp });
    byId
      .get(task.matterId)
      .push({
        kind: 'task',
        id: task.id,
        at: task.due,
        time: task.dueTime || '',
        title: task.title,
        overdue,
        group: overdue ? 0 : task.due === today ? 1 : 2,
        order: task.due + 'T' + (task.dueTime || '00:00') + ':00',
      });
  }
  for (const [table, kind] of [
    ['hearings', 'hearing'],
    ['meetings', 'meeting'],
  ])
    for (const event of snapshot[table] || []) {
      if (!byId.has(event.matterId) || event.restricted) continue;
      const start = Date.parse(event.start),
        end = Date.parse(event.end || event.start),
        day = dayKey(start, timeZone);
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= timestamp || day > lastDay)
        continue;
      const ongoing = start <= timestamp;
      byId
        .get(event.matterId)
        .push({
          kind,
          id: event.id,
          at: event.start,
          title: event.title,
          ongoing,
          group: 1 + Number(day > today),
          order: ongoing
            ? today + 'T00:00:00'
            : day +
              'T' +
              new Intl.DateTimeFormat('en-GB', {
                timeZone,
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
              }).format(new Date(start)),
        });
    }
  return rows
    .map((m) => {
      const reasons = byId
        .get(m.id)
        .sort(
          (a, b) =>
            a.group - b.group ||
            a.order.localeCompare(b.order) ||
            a.kind.localeCompare(b.kind) ||
            String(a.id).localeCompare(String(b.id)),
        );
      return {
        matter: m,
        reason: reasons[0] || { kind: 'updated', at: m.updatedAt || m.createdAt || '' },
        group: reasons[0]?.group ?? 3,
      };
    })
    .sort(
      (a, b) =>
        a.group - b.group ||
        (a.group < 3 ? a.reason.order.localeCompare(b.reason.order) : 0) ||
        (Date.parse(b.matter.updatedAt || b.matter.createdAt) || 0) -
          (Date.parse(a.matter.updatedAt || a.matter.createdAt) || 0) ||
        String(a.matter.number || a.matter.id).localeCompare(
          String(b.matter.number || b.matter.id),
          'uk',
          { numeric: true },
        ),
    );
}
