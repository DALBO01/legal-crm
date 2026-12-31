import test from 'node:test';
import assert from 'node:assert/strict';
import { prioritizeDashboardMatters } from '../src/dashboard-matters.mjs';
const now = '2026-10-30T08:00:00Z';
const matter = (id, updatedAt = '2026-10-01') => ({
  id,
  number: id,
  memberIds: ['me'],
  status: 'Відкрита',
  updatedAt,
});
const base = () => ({
  actor: { id: 'me' },
  matters: ['old', 'recent', 'event', 'due', 'overdue', 'later'].map((id) =>
    matter(id, id === 'recent' ? '2026-10-30' : '2026-10-01'),
  ),
  tasks: [],
  hearings: [],
  meetings: [],
});
test('dashboard ranks overdue, today, next seven days, then recent work without mutating snapshot', () => {
  const s = base();
  s.tasks = [
    { id: 't1', matterId: 'overdue', due: '2026-10-29' },
    { id: 't2', matterId: 'due', due: '2026-10-30' },
    { id: 't3', matterId: 'later', due: '2026-11-02' },
  ];
  s.hearings = [
    { id: 'h', matterId: 'event', start: '2026-10-30T14:00:00Z', end: '2026-10-30T14:30:00Z' },
  ];
  const before = structuredClone(s);
  assert.deepEqual(
    prioritizeDashboardMatters(s, { now }).map((r) => r.matter.id),
    ['overdue', 'due', 'event', 'later', 'recent', 'old'],
  );
  assert.deepEqual(s, before);
});
test('finished tasks and elapsed events do not keep irrelevant cases at the top', () => {
  const s = base();
  s.tasks = [{ id: 't', matterId: 'old', due: '2026-10-10', status: 'Виконано' }];
  s.hearings = [
    { id: 'h', matterId: 'old', start: '2026-10-30T06:00:00Z', end: '2026-10-30T07:00:00Z' },
  ];
  assert.equal(prioritizeDashboardMatters(s, { now })[0].matter.id, 'recent');
});
test('closed and other teams cases and restricted schedule fields are never added', () => {
  const s = base();
  s.matters.push(
    { ...matter('closed'), status: 'Закрита' },
    { ...matter('other'), memberIds: ['other'] },
  );
  s.hearings = [
    {
      id: 'restricted',
      matterId: 'old',
      restricted: true,
      start: '2026-10-30T10:00:00Z',
      end: '2026-10-30T11:00:00Z',
    },
  ];
  const rows = prioritizeDashboardMatters(s, { now });
  assert.equal(rows.length, 6);
  assert.equal(rows.find((x) => x.matter.id === 'old').reason.kind, 'updated');
});
test('the earliest actionable reason wins and meetings also count', () => {
  const s = base();
  s.tasks = [{ id: 'later', matterId: 'event', due: '2026-11-03' }];
  s.meetings = [
    { id: 'm', matterId: 'event', start: '2026-10-30T08:30:00Z', end: '2026-10-30T09:00:00Z' },
  ];
  const r = prioritizeDashboardMatters(s, { now })[0];
  assert.equal(r.matter.id, 'event');
  assert.equal(r.reason.kind, 'meeting');
});
test('ongoing overnight hearings are visible and day-based deadlines use Kyiv date', () => {
  const s = base();
  s.tasks = [{ id: 't', matterId: 'due', due: '2026-10-31' }];
  s.hearings = [
    { id: 'h', matterId: 'event', start: '2026-10-30T20:00:00Z', end: '2026-10-31T02:00:00Z' },
  ];
  const rows = prioritizeDashboardMatters(s, { now: '2026-10-30T23:30:00Z' });
  assert.equal(rows.find((x) => x.matter.id === 'due').group, 1);
  assert.equal(rows.find((x) => x.matter.id === 'event').reason.ongoing, true);
});
test('far-future and invalid dates do not outrank current work and all cases remain reachable', () => {
  const s = base();
  s.tasks = [{ id: 't', matterId: 'old', due: '2027-01-01' }];
  s.hearings = [{ id: 'invalid', matterId: 'old', start: 'invalid', end: 'invalid' }];
  const rows = prioritizeDashboardMatters(s, { now });
  assert.equal(rows[0].matter.id, 'recent');
  assert.equal(rows.length, 6);
});
test('a deadline earlier today takes the overdue priority while later deadlines stay due today', () => {
  const s = base(),
    due = '2026-11-18';
  s.tasks = [
    { id: 'early', matterId: 'overdue', due, dueTime: '09:30' },
    { id: 'late', matterId: 'due', due, dueTime: '12:00' },
  ];
  const rows = prioritizeDashboardMatters(s, { now: '2026-11-18T08:00:00Z' });
  assert.equal(rows[0].matter.id, 'overdue');
  assert.equal(rows[0].reason.overdue, true);
  assert.equal(rows[0].reason.time, '09:30');
  assert.equal(rows[1].reason.overdue, false);
  assert.equal(rows[1].reason.time, '12:00');
});
