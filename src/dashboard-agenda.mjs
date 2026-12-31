// Calculations use the same permission-filtered snapshot as the calendars.
// Never use the system timezone for a date from the Kyiv office.
import { calendarEventInstant, clock, dateKey, kyivTimestamp, shiftDate } from './kyiv-calendar.mjs';
import { taskIsOverdue } from './task-deadline.mjs';
import { daySelection } from './dashboard-scope.mjs';

const minute = 60000;
const byStart = (a, b) =>
  a.startMs - b.startMs || a.endMs - b.endMs || String(a.id).localeCompare(String(b.id));

function schedule(rows, type, actor) {
  const events = [];
  for (const row of rows) {
    const startMs = calendarEventInstant(row.start);
    if (!Number.isFinite(startMs)) continue;
    const end = calendarEventInstant(row.end);
    const endMs = end > startMs ? end : startMs;
    const own =
      type === 'hearing'
        ? row.advocateId === actor
        : row.creatorId === actor || row.participantIds?.includes(actor);
    events.push({
      ...row,
      type,
      own: Boolean(own),
      startMs,
      endMs,
      day: dateKey(startMs),
      start: new Date(startMs).toISOString(),
      end: endMs > startMs ? new Date(endMs).toISOString() : '',
    });
  }
  return events.sort(byStart);
}

export function dashboardAgenda(view, now = Date.now(), selection = daySelection(view)) {
  const actor = view.actor.id,
    day = dateKey(now),
    permit = (key) => view.permissions.modules.includes(key);
  const allHearings = permit('hearings') ? schedule(view.hearings, 'hearing', actor) : [];
  const hearings = allHearings.filter(selection.showHearing);
  const roomBookings = permit('meetings') ? schedule(view.meetings, 'meeting', actor) : [];
  const meetings = roomBookings.filter(selection.showMeeting);
  const personalMeetings = meetings.filter((row) => row.own);
  const teamEvents = [...hearings, ...personalMeetings].sort(byStart);
  const personal = teamEvents.filter((row) => row.own);
  const mine = permit('tasks')
    ? view.tasks.filter((t) => t.assigneeId === actor && selection.showTask(t))
    : [];
  const busy = [...allHearings, ...roomBookings].filter((row) => row.own).sort(byStart);
  return {
    now,
    day,
    allHearings,
    hearings,
    meetings,
    personal,
    personalMeetings,
    teamEvents,
    mine,
    busy,
    roomBookings,
    visible: selection.visible,
    bufferMinutes: view.settings?.bufferMinutes ?? 15,
  };
}

export function agendaForMode(agenda, mode) {
  if (mode === 'meetings') return agenda.personalMeetings;
  if (mode === 'hearings') return agenda.hearings;
  if (mode === 'mine') return agenda.personal;
  if (mode === 'tasks') return [];
  return agenda.teamEvents;
}

// Show current commitments first, then the next known event even if it is days away.
export function nextEvent(agenda, mode) {
  return agendaForMode(agenda, mode).find((item) => item.endMs > agenda.now);
}

export function plannerWeek(agenda, mode, first = agenda.day) {
  const days = Array.from({ length: 7 }, (_, index) => ({ date: shiftDate(first, index), items: [] }));
  const matching = agendaForMode(agenda, mode),
    midnight = Date.parse(kyivTimestamp(first, '00:00'));
  const byDay = new Map(days.map((day) => [day.date, day.items]));
  for (const item of matching) {
    if (item.day > days[6].date) break;
    if (item.day < first && item.endMs <= midnight) continue;
    const last = dateKey(Math.max(item.startMs, item.endMs - 1));
    if (last < first) continue;
    for (const { date, items } of days) if (date >= item.day && date <= last) items.push(item);
  }
  if (!['meetings', 'hearings'].includes(mode)) {
    for (const task of agenda.mine) {
      if (task.status !== 'Виконано' && byDay.has(task.due))
        byDay.get(task.due).push({ ...task, type: 'task' });
    }
  }
  for (const day of days) {
    const key = (item) =>
      item.type === 'task'
        ? item.dueTime || '24:00'
        : item.day < day.date
          ? '00:00'
          : clock(item.startMs);
    const past = (item) => Number(day.date === agenda.day && item.endMs <= agenda.now);
    day.items.sort((a, b) => past(a) - past(b) || key(a).localeCompare(key(b)));
  }
  return days;
}

export function taskProgress(agenda, mode) {
  const { day, now } = agenda,
    last = shiftDate(day, mode === 'week' ? 6 : 0);
  const tasks = agenda.mine.filter((t) => mode === 'all' || (t.due >= day && t.due <= last));
  const done = tasks.filter((t) => t.status === 'Виконано').length;
  const late = tasks.filter((t) => taskIsOverdue(t, { today: day, now })).length;
  const total = tasks.length,
    remaining = total - done;
  return { total, done, remaining, late, percent: total ? Math.round((done * 100) / total) : 0 };
}

export function agendaClashes(agenda, mode) {
  const last = shiftDate(agenda.day, mode === 'today' ? 0 : mode === 'month' ? 29 : 6);
  const events = agenda.personal.filter(
    (e) => e.day <= last && e.endMs > agenda.now && e.endMs > e.startMs,
  );
  const pairs = [];
  for (let i = 0; i < events.length; i++) {
    const a = events[i];
    for (let j = i + 1; j < events.length && events[j].startMs < a.endMs; j++) {
      const b = events[j];
      pairs.push({ a, b, start: b.startMs, end: Math.min(a.endMs, b.endMs) });
    }
  }
  return pairs;
}

export function availableIntervals(agenda, card, day = agenda.day, rooms = []) {
  const stamp = (h) => Date.parse(kyivTimestamp(day, String(h).padStart(2, '0') + ':00'));
  const from = stamp(card.from ?? 9),
    to = stamp(card.to ?? 18);
  const length = (card.mode === 'long' ? 120 : card.mode === 'hour' ? 60 : 30) * minute;
  const intervals = [];
  const add = (start, end) => {
    const rounded = Math.ceil(start / (15 * minute)) * 15 * minute;
    if (rounded + length > end) return;
    const pad = agenda.bufferMinutes * minute;
    let room, bookingStart;
    for (let at = rounded; at + length <= end && rooms.length; at += 15 * minute) {
      room = rooms.find(
        (name) =>
          !(agenda.roomBookings || agenda.meetings).some(
            (item) => item.room === name && item.startMs < at + length + pad && item.endMs + pad > at,
          ),
      );
      if (room) {
        bookingStart = at;
        break;
      }
    }
    intervals.push({ start: rounded, end, room, bookingStart, duration: length / minute });
  };
  let cursor = Math.max(from, agenda.now);
  for (const event of agenda.busy || agenda.personal) {
    if (event.startMs >= to || cursor >= to) break;
    if (event.endMs <= cursor || event.endMs <= event.startMs) continue;
    add(cursor, event.startMs);
    cursor = Math.max(cursor, event.endMs);
  }
  add(cursor, to);
  return intervals;
}

export function mattersWithoutPlan(view, agenda, mode) {
  const actor = view.actor.id;
  const planned = new Set(
    (view.tasks || []).filter((t) => t.status !== 'Виконано').map((t) => t.matterId),
  );
  for (const row of [...agenda.allHearings, ...(agenda.roomBookings || agenda.meetings)]) {
    if (row.endMs > agenda.now && !row.restricted) planned.add(row.matterId);
  }
  return view.matters
    .filter(
      (m) =>
        agenda.visible.has(m.id) &&
        m.status !== 'Закрита' &&
        !planned.has(m.id) &&
        (mode !== 'own' || m.responsibleId === actor),
    )
    .sort((a, b) =>
      String(a.updatedAt || a.createdAt || '').localeCompare(String(b.updatedAt || b.createdAt || '')),
    );
}
