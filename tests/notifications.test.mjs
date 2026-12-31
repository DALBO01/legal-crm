import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentNotifications,
  notificationSummary,
  pruneDismissals,
  notificationActorKey,
} from '../src/notifications.mjs';
const now = Date.parse('2026-10-29T08:00:00Z'),
  hour = 3600000,
  date = (delta) => new Date(now + delta).toISOString();
function fixture() {
  return {
    actor: { id: 'me', role: 'lawyer' },
    users: [{ id: 'boss', name: 'Адвокат 01' }],
    matters: [{ id: 'm', title: 'Тестова справа', memberIds: ['me', 'boss'] }],
    hearings: [
      {
        id: 'h',
        matterId: 'm',
        advocateId: 'boss',
        start: date(30 * 60000),
        end: date(hour),
        court: 'Тестовий суд',
      },
    ],
    meetings: [
      {
        id: 'e',
        title: 'Моя зустріч',
        room: 'Переговорна',
        participantIds: ['me'],
        start: date(2 * hour),
        end: date(3 * hour),
      },
    ],
    tasks: [
      {
        id: 't',
        title: 'Моє завдання',
        assigneeId: 'me',
        due: '2026-10-29',
        status: 'Заплановано',
        priority: 'Звичайний',
      },
    ],
  };
}
test('current reminders include team advocate hearings, own meetings and own unfinished tasks', () => {
  const s = fixture(),
    items = currentNotifications(s, now);
  assert.deepEqual(new Set(items.map((i) => i.table)), new Set(['hearings', 'meetings', 'tasks']));
  assert.equal(items.find((i) => i.id === 'h').level, 2);
  assert.equal(items.find((i) => i.id === 'e').level, 1);
  assert.equal(items.find((i) => i.id === 't').level, 2);
  assert.equal(notificationSummary(items).count, 3);
});
test('other peoples schedules and tasks do not become personal reminders', () => {
  const s = fixture();
  s.hearings.push({
    id: 'other-h',
    advocateId: 'other',
    restricted: true,
    start: date(15 * 60000),
    end: date(hour),
  });
  s.meetings.push({ ...s.meetings[0], id: 'other-e', participantIds: ['other'], creatorId: 'other' });
  s.tasks.push({ ...s.tasks[0], id: 'other-t', assigneeId: 'other' });
  assert.equal(currentNotifications(s, now).length, 3);
});
test('reception sees safe public schedule wording and never receives task details', () => {
  const s = fixture();
  s.actor = { id: 'reception', role: 'reception' };
  const items = currentNotifications(s, now);
  assert.equal(items.length, 2);
  assert.ok(!JSON.stringify(items).includes('Тестовий суд'));
  assert.ok(!JSON.stringify(items).includes('Тестова справа'));
  assert.ok(!JSON.stringify(items).includes('Моя зустріч'));
  assert.ok(items.find((i) => i.table === 'hearings').title.includes('Адвокат 01'));
});
test('past/deleted/completed/rescheduled records disappear while ongoing events remain urgent', () => {
  const s = fixture();
  s.tasks[0].status = 'Виконано';
  s.hearings[0].start = date(-hour);
  s.hearings[0].end = date(-1);
  s.meetings[0].start = date(-10 * 60000);
  s.meetings[0].end = date(5 * 60000);
  let items = currentNotifications(s, now);
  assert.equal(items.length, 1);
  assert.equal(items[0].label, 'Триває зараз');
  assert.equal(items[0].level, 3);
  s.meetings[0].start = date(25 * hour);
  s.meetings[0].end = date(26 * hour);
  assert.equal(currentNotifications(s, now).length, 0);
});
test('a dismissed day reminder may return when its urgency changes, but not on an unrelated edit', () => {
  const s = fixture();
  const item = currentNotifications(s, now).find((i) => i.id === 'e'),
    hidden = { [item.key]: item.expiresAt };
  assert.equal(Object.keys(pruneDismissals(hidden, currentNotifications(s, now), now)).length, 1);
  s.meetings[0].title = 'Інша назва тієї самої зустрічі';
  assert.equal(currentNotifications(s, now).find((i) => i.id === 'e').key, item.key);
  const later = now + 90 * 60000;
  assert.notEqual(currentNotifications(s, later).find((i) => i.id === 'e').key, item.key);
  assert.equal(Object.keys(pruneDismissals(hidden, currentNotifications(s, later), later)).length, 0);
});
test('dismissal keys carry no legal text and are isolated by profile; pruning is bounded', () => {
  const s = fixture(),
    items = currentNotifications(s, now);
  assert.ok(items.every((i) => /^[a-z0-9]+$/u.test(i.key)));
  assert.notEqual(notificationActorKey('me'), notificationActorKey('other'));
  assert.deepEqual(pruneDismissals({ unknown: now + hour, [items[0].key]: now - 1 }, items, now), {});
  assert.equal(notificationSummary([]).level, 0);
});
test('due tasks escalate without confusing future tasks, and completed work cannot keep bell red', () => {
  const s = fixture();
  s.hearings = [];
  s.meetings = [];
  s.tasks[0].due = '2026-10-28';
  assert.equal(notificationSummary(currentNotifications(s, now)).level, 3);
  s.tasks[0].status = 'Виконано';
  assert.equal(notificationSummary(currentNotifications(s, now)).level, 0);
  s.tasks[0].status = 'Заплановано';
  s.tasks[0].due = '2026-10-31';
  assert.equal(currentNotifications(s, now).length, 0);
  s.tasks[0].due = '2026-10-30';
  assert.equal(currentNotifications(s, now)[0].level, 1);
});
