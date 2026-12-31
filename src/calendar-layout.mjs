import { calendarEventInstant, clock, kyivTimestamp, shiftDate } from './kyiv-calendar.mjs';

// Calendar geometry follows Kyiv wall time while records retain their actual timestamps.
export const HOUR_HEIGHT = 64;
export const MIN_EVENT_HEIGHT = 22;
const minute = (instant) => {
  const [hour, minutes] = clock(instant).split(':').map(Number);
  return hour * 60 + minutes + new Date(instant).getUTCSeconds() / 60;
};
function calendarSegment(record, start, end) {
  const a = calendarEventInstant(record.start),
    b = calendarEventInstant(record.end);
  if (!(a < end && b > start && b > a)) return null;
  const startMinute = a < start ? 0 : minute(a),
    rawEnd = b >= end ? 1440 : minute(b);
  const endMinute = rawEnd > startMinute ? rawEnd : Math.min(1440, startMinute + (b - a) / 60000);
  return { ...record, startMinute, endMinute, continuesBefore: a < start, continuesAfter: b > end };
}
export function daySegments(records, day) {
  const start = Date.parse(kyivTimestamp(day, '00:00')),
    end = Date.parse(kyivTimestamp(shiftDate(day, 1), '00:00'));
  return records
    .map((record) => calendarSegment(record, start, end))
    .filter(Boolean)
    .sort(
      (a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute || a.id.localeCompare(b.id),
    );
}
export function positionDay(segments, maxLanes = 3) {
  const groups = [];
  let group = [],
    end = -1;
  for (const e of segments) {
    const displayEnd = Math.max(e.endMinute, e.startMinute + (MIN_EVENT_HEIGHT / HOUR_HEIGHT) * 60);
    if (group.length && e.startMinute >= end) {
      groups.push(group);
      group = [];
      end = -1;
    }
    group.push({ ...e, displayEnd });
    end = Math.max(end, displayEnd);
  }
  if (group.length) groups.push(group);
  const events = [],
    overflow = [];
  for (const group of groups) {
    const laneEnds = [];
    const placed = group.map((e) => {
      let lane = laneEnds.findIndex((end) => end <= e.startMinute);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = e.displayEnd;
      return { ...e, lane };
    });
    const lanes = Math.min(laneEnds.length, maxLanes),
      limit = laneEnds.length > maxLanes ? maxLanes - 1 : lanes;
    const hidden = placed.filter((e) => e.lane >= limit);
    events.push(...placed.filter((e) => e.lane < limit).map((e) => ({ ...e, lanes })));
    if (hidden.length)
      overflow.push({
        startMinute: Math.min(...hidden.map((e) => e.startMinute)),
        displayEnd: Math.max(...hidden.map((e) => e.displayEnd)),
        count: hidden.length,
        ids: hidden.map((e) => e.id),
        lane: lanes - 1,
        lanes,
      });
  }
  return { events, overflow };
}

export const DAY_START_MINUTE = 300;
export const OFFICE_DAY_RANGE = Object.freeze({ startMinute: DAY_START_MINUTE, endMinute: 1440 });
export const HEARING_DAY_RANGE = Object.freeze({ startMinute: 420, endMinute: 1320 });
export function calendarDayRange(office = false) {
  return office ? OFFICE_DAY_RANGE : HEARING_DAY_RANGE;
}
export function visibleDaySegments(records, day, range = OFFICE_DAY_RANGE) {
  return daySegments(records, day)
    .filter((e) => e.endMinute > range.startMinute && e.startMinute < range.endMinute)
    .map((e) => ({
      ...e,
      startMinute: Math.max(range.startMinute, e.startMinute),
      endMinute: Math.min(range.endMinute, e.endMinute),
      continuesBefore: e.continuesBefore || e.startMinute < range.startMinute,
      continuesAfter: e.continuesAfter || e.endMinute > range.endMinute,
    }));
}
// Include crossing records too, so an early start or a late ending remains discoverable.
export function outsideDaySegments(records, day, range = HEARING_DAY_RANGE) {
  return daySegments(records, day).filter(
    (e) => e.startMinute < range.startMinute || e.endMinute > range.endMinute,
  );
}
