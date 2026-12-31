import test from 'node:test';
import assert from 'node:assert/strict';
import {
  daySegments,
  positionDay,
  HOUR_HEIGHT,
  MIN_EVENT_HEIGHT,
  visibleDaySegments,
  outsideDaySegments,
  calendarDayRange,
  HEARING_DAY_RANGE,
  OFFICE_DAY_RANGE,
} from '../src/calendar-layout.mjs';
import { calendarInputTimestamp, kyivDateTime } from '../src/kyiv-calendar.mjs';
const day = '2026-10-03';
const e = (id, start, end) => ({ id, start: day + 'T' + start + ':00', end: day + 'T' + end + ':00' });
test('a busy day keeps events at their clock position and bounds simultaneous lanes', () => {
  const records = Array.from({ length: 40 }, (_, i) =>
    e('e' + String(i).padStart(2, '0'), '10:00', '11:00'),
  );
  const layout = positionDay(daySegments(records, day), 3);
  assert.equal(layout.events.length, 2);
  assert.equal(layout.overflow[0].count, 38);
  assert.equal((layout.events[0].startMinute / 60) * HOUR_HEIGHT, 640);
  assert.equal(layout.events[0].endMinute, 660);
  assert.equal(
    new Set([...layout.events.map((e) => e.id), ...layout.overflow.flatMap((e) => e.ids)]).size,
    40,
  );
});
test('short adjacent events get separate display lanes without covering each other', () => {
  const layout = positionDay(
    daySegments([e('a', '10:00', '10:05'), e('b', '10:05', '10:10'), e('c', '10:10', '10:15')], day),
    4,
  );
  assert.equal(layout.events.length, 3);
  assert.equal(layout.overflow.length, 0);
  for (let i = 0; i < layout.events.length; i++)
    for (let j = i + 1; j < layout.events.length; j++) {
      const a = layout.events[i],
        b = layout.events[j];
      assert.ok(a.lane !== b.lane || a.displayEnd <= b.startMinute || b.displayEnd <= a.startMinute);
    }
  assert.ok(
    layout.events.every(
      (e) => ((e.displayEnd - e.startMinute) / 60) * HOUR_HEIGHT >= MIN_EVENT_HEIGHT - 0.0001,
    ),
  );
});
test('consecutive and chained events reuse lanes and remain visible', () => {
  const layout = positionDay(
    daySegments(
      [
        e('a', '09:00', '10:00'),
        e('b', '09:30', '10:30'),
        e('c', '10:00', '11:00'),
        e('d', '11:00', '12:00'),
      ],
      day,
    ),
  );
  assert.equal(layout.events.length, 4);
  assert.equal(
    layout.events.find((e) => e.id === 'a').lane,
    layout.events.find((e) => e.id === 'c').lane,
  );
  assert.equal(layout.events.find((e) => e.id === 'd').lanes, 1);
});
test('overnight and multi-day records appear on every intersecting day', () => {
  const records = [
    { id: 'overnight', start: '2026-10-03T23:45:00', end: '2026-10-04T00:15:00' },
    { id: 'long', start: '2026-10-02T12:00:00', end: '2026-10-05T09:00:00' },
  ];
  const a = daySegments(records, day),
    b = daySegments(records, '2026-10-04');
  assert.equal(a.find((e) => e.id === 'overnight').endMinute, 1440);
  assert.equal(a.find((e) => e.id === 'overnight').continuesAfter, true);
  assert.equal(b.find((e) => e.id === 'overnight').startMinute, 0);
  assert.equal(b.find((e) => e.id === 'overnight').continuesBefore, true);
  assert.equal(a.find((e) => e.id === 'long').endMinute, 1440);
  assert.equal(b.length, 2);
  assert.equal(daySegments(records, '2026-10-06').length, 0);
});

test('hourly view starts at 05:00 without deleting early events from day lists', async () => {
  const { visibleDaySegments, daySegments } = await import('../src/calendar-layout.mjs');
  const day = '2026-10-18',
    events = [
      { id: 'early', start: day + 'T02:00:00', end: day + 'T03:00:00' },
      { id: 'cross', start: day + 'T04:30:00', end: day + 'T05:30:00' },
      { id: 'normal', start: day + 'T08:00:00', end: day + 'T09:00:00' },
    ];
  assert.equal(daySegments(events, day).length, 3);
  const visible = visibleDaySegments(events, day);
  assert.deepEqual(
    visible.map((e) => e.id),
    ['cross', 'normal'],
  );
  assert.equal(visible[0].startMinute, 300);
  assert.equal(visible[0].continuesBefore, true);
  assert.equal(events[1].start, day + 'T04:30:00');
});

test('hearings show 07–22 and retain all outside and crossing events for the day list', () => {
  const records = [
      e('early', '05:00', '06:00'),
      e('morning-cross', '06:45', '07:30'),
      e('opening', '07:00', '07:30'),
      e('evening-cross', '21:45', '22:30'),
      e('late', '22:00', '23:00'),
    ],
    before = structuredClone(records);
  const visible = visibleDaySegments(records, day, HEARING_DAY_RANGE);
  assert.deepEqual(
    visible.map((x) => x.id),
    ['morning-cross', 'opening', 'evening-cross'],
  );
  assert.equal(visible[0].startMinute, 420);
  assert.equal(visible[0].continuesBefore, true);
  assert.equal(visible.at(-1).endMinute, 1320);
  assert.equal(visible.at(-1).continuesAfter, true);
  assert.deepEqual(
    outsideDaySegments(records, day).map((x) => x.id),
    ['early', 'morning-cross', 'evening-cross', 'late'],
  );
  assert.equal(daySegments(records, day).length, 5);
  assert.deepEqual(records, before);
  assert.equal(calendarDayRange(false), HEARING_DAY_RANGE);
  assert.equal(calendarDayRange(true), OFFICE_DAY_RANGE);
  assert.deepEqual(
    visibleDaySegments(records, day, OFFICE_DAY_RANGE).map((x) => x.id),
    records.map((x) => x.id),
  );
});

test('multi-day hearings clip both boundaries and short late events keep minimum display height', () => {
  const records = [
    { id: 'multi', start: '2026-10-02T23:00:00', end: '2026-10-04T09:00:00' },
    e('last-minute', '21:59', '22:00'),
  ];
  const visible = visibleDaySegments(records, day, HEARING_DAY_RANGE),
    multi = visible.find((x) => x.id === 'multi');
  assert.equal(multi.startMinute, 420);
  assert.equal(multi.endMinute, 1320);
  assert.equal(multi.continuesBefore, true);
  assert.equal(multi.continuesAfter, true);
  const layout = positionDay(visible, 4),
    late = layout.events.find((x) => x.id === 'last-minute');
  assert.ok(((late.displayEnd - late.startMinute) / 60) * HOUR_HEIGHT >= MIN_EVENT_HEIGHT - 0.0001);
  assert.ok(
    ((late.startMinute - 420) / 60) * HOUR_HEIGHT + MIN_EVENT_HEIGHT <=
      ((1320 - 420) / 60) * HOUR_HEIGHT + MIN_EVENT_HEIGHT,
  );
  assert.equal(daySegments(records, '2026-10-04').length, 1);
  assert.equal(visibleDaySegments(records, '2026-10-04', HEARING_DAY_RANGE)[0].endMinute, 540);
});

test('real event instants use Kyiv days and minutes across the daylight-saving transition', () => {
  const overnight = { id: 'overnight', start: '2026-03-28T21:55:00Z', end: '2026-03-28T22:15:00Z' };
  assert.equal(daySegments([overnight], '2026-03-28')[0].startMinute, 1435);
  assert.equal(daySegments([overnight], '2026-03-29')[0].endMinute, 15);
  const summer = { id: 'summer', start: '2026-03-29T01:00:00Z', end: '2026-03-29T01:30:00Z' };
  assert.equal(daySegments([summer], '2026-03-29')[0].startMinute, 240);
  assert.throws(() => calendarInputTimestamp('2026-03-29T03:15'), /переведення годинника/);
});

test('changing an event title keeps the exact instant within a repeated Kyiv hour', () => {
  const first = '2026-10-25T00:30:00.000Z',
    second = '2026-10-25T01:30:00.000Z';
  assert.equal(kyivDateTime(first), '2026-10-25T03:30');
  assert.equal(kyivDateTime(second), '2026-10-25T03:30');
  assert.equal(calendarInputTimestamp('2026-10-25T03:30', first), first);
  assert.equal(calendarInputTimestamp('2026-10-25T03:30', second), second);
  assert.equal(calendarInputTimestamp('2026-10-25T04:30', first), '2026-10-25T02:30:00.000Z');
});
