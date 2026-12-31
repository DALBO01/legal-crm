import { dateKey, shiftDate } from './kyiv-calendar.mjs';
export { ZONE, clock, dateKey, kyivTimestamp, shiftDate } from './kyiv-calendar.mjs';
export function personalSchedule(snapshot, day, { allTasks = false } = {}) {
  const id = snapshot.actor.id,
    mine = new Set(snapshot.matters.filter((m) => m.memberIds?.includes(id)).map((m) => m.id));
  const hearings = snapshot.hearings
    .filter(
      (e) =>
        dateKey(e.start) === day &&
        (e.advocateId === id ||
          (e.byCase && e.advocateId === 'unassigned' && mine.has(e.matterId)) ||
          (snapshot.actor.role !== 'leader' && (mine.has(e.matterId) || (e.automatic && !e.matterId)))),
    )
    .map((e) => ({ ...e, type: 'hearing' }));
  const meetings = snapshot.meetings
    .filter(
      (e) =>
        e.start && dateKey(e.start) === day && (e.creatorId === id || e.participantIds?.includes(id)),
    )
    .map((e) => ({ ...e, type: 'meeting' }));
  const tasks = snapshot.tasks
    .filter(
      (t) =>
        t.assigneeId === id &&
        t.status !== 'Виконано' &&
        (allTasks || t.due === day || (day === dateKey() && t.due < day)),
    )
    .map((t) => ({ ...t, type: 'task' }));
  const events = [...hearings, ...meetings].sort(
    (a, b) => a.start.localeCompare(b.start) || a.id.localeCompare(b.id),
  );
  tasks.sort(
    (a, b) =>
      a.due.localeCompare(b.due) ||
      String(a.dueTime || '23:59').localeCompare(b.dueTime || '23:59') ||
      a.id.localeCompare(b.id),
  );
  return { hearings, meetings, tasks, events };
}
export function shiftMonth(day, n) {
  const d = new Date(day + 'T12:00:00Z'),
    wanted = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(wanted, last));
  return d.toISOString().slice(0, 10);
}
export function monthDays(day) {
  const first = day.slice(0, 8) + '01',
    start = shiftDate(first, -((new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7)),
    count = new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)), 0)).getUTCDate(),
    offset = (new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7;
  return Array.from({ length: Math.ceil((offset + count) / 7) * 7 }, (_, i) => shiftDate(start, i));
}

export function calendarMarks(snapshot) {
  const out = new Map();
  if (!snapshot) return out;
  const id = snapshot.actor.id,
    mine = new Set(snapshot.matters.filter((m) => m.memberIds?.includes(id)).map((m) => m.id));
  const add = (day, type) => {
    const entry = out.get(day) || { hearings: 0, meetings: 0, tasks: 0 };
    entry[type]++;
    out.set(day, entry);
  };
  for (const e of snapshot.hearings)
    if (
      e.advocateId === id ||
      (e.byCase && e.advocateId === 'unassigned' && mine.has(e.matterId)) ||
      (snapshot.actor.role !== 'leader' && (mine.has(e.matterId) || (e.automatic && !e.matterId)))
    ) {
      const day = dateKey(e.start);
      add(day, 'hearings');
      if (e.automatic) {
        const mark = out.get(day);
        mark.automatic = (mark.automatic || 0) + 1;
      }
    }
  for (const e of snapshot.meetings)
    if (e.start && (e.creatorId === id || e.participantIds?.includes(id)))
      add(dateKey(e.start), 'meetings');
  for (const t of snapshot.tasks)
    if (t.assigneeId === id && t.status !== 'Виконано') add(t.due, 'tasks');
  return out;
}
