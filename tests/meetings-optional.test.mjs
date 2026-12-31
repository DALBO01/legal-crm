import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, snapshot } from '../src/core.mjs';
const seed = () => initialize(true, new Date('2026-10-03T12:00:00+03:00'));
const save = (s, data, id) => execute(s, 'lawyer-1', { type: 'save', table: 'meetings', id, data });
test('meeting without title, participants or schedule includes its author and survives edits', () => {
  let s = save(seed(), { room: 'Переговорна' });
  let n = s.meetings.at(-1);
  assert.equal(n.title, 'Зустріч');
  assert.equal(n.start, '');
  assert.equal(n.end, '');
  assert.deepEqual(n.participantIds, ['lawyer-1']);
  assert.equal(n.participants, s.users.find((u) => u.id === 'lawyer-1').name);
  s = save(s, { participantIds: ['lead-1'], externalParticipants: 'Відвідувач' }, n.id);
  n = s.meetings.at(-1);
  assert.deepEqual(n.participantIds, ['lawyer-1', 'lead-1']);
  assert.match(n.participants, /Відвідувач/);
  assert.equal(snapshot(s, 'reception').meetings.at(-1).canEdit, false);
});
test('an unscheduled meeting can be booked; incomplete dates and room overlap are rejected', () => {
  let s = save(seed(), { room: 'Переговорна' }),
    n = s.meetings.at(-1),
    existing = s.meetings[0];
  const scheduled = save(s, { start: existing.start, room: 'Кабінет 2' }, n.id);
  assert.equal(new Date(scheduled.meetings.at(-1).end) - new Date(existing.start), 15 * 60000);
  assert.throws(() => save(s, { end: existing.end }, n.id), /Початок/);
  assert.throws(() => save(s, { start: existing.start, end: existing.end }, n.id), /зайняте/);
  s = save(s, { start: existing.start, end: existing.end, room: 'Кабінет 2' }, n.id);
  assert.equal(s.meetings.at(-1).start, existing.start);
  s = save(s, { start: '', end: '' }, n.id);
  assert.equal(s.meetings.at(-1).end, '');
  assert.throws(() => save(s, { participantIds: ['missing'] }, n.id), /Учасник/);
});
test('start-only events receive minimum duration; shorter events cannot be saved', () => {
  const s = seed(),
    start = '2026-12-10T10:00:00Z';
  const meeting = save(s, { start, room: 'Кабінет 2' }).meetings.at(-1);
  assert.equal(new Date(meeting.end) - new Date(start), 15 * 60000);
  assert.throws(() => save(s, { start, end: '2026-12-10T10:14:00Z', room: 'Кабінет 2' }), /15/);
  const h = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'hearings',
    data: { matterId: 'matter-1', start, advocateId: 'lead-1', court: 'Тестовий суд' },
  }).hearings.at(-1);
  assert.equal(new Date(h.end) - new Date(start), 30 * 60000);
  assert.throws(
    () =>
      execute(s, 'lawyer-1', {
        type: 'save',
        table: 'hearings',
        data: {
          matterId: 'matter-1',
          start,
          end: '2026-12-10T10:29:00Z',
          advocateId: 'lead-1',
          court: 'Тестовий суд',
        },
      }),
    /30/,
  );
});
