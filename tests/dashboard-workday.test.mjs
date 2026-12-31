import test from 'node:test';
import assert from 'node:assert/strict';
import { kyivTimestamp, clock } from '../src/kyiv-calendar.mjs';
import {
  dashboardAgenda,
  availableIntervals,
  agendaClashes,
  plannerWeek,
  taskProgress,
  mattersWithoutPlan,
  nextEvent,
} from '../src/dashboard-agenda.mjs';
import {
  dashboardLayoutFor,
  withDashboardLayout,
  normalizeDashboardLayout,
  DASHBOARD_TEMPLATES,
  applyDashboardTemplate,
  dashboardGridSlots,
  dashboardShortcuts,
  supportsDashboardShortcut,
} from '../src/dashboard-layout.mjs';

const date = '2026-12-31',
  at = (value) => kyivTimestamp(date, value);
const fixture = () => ({
  permissions: { modules: ['hearings', 'meetings', 'tasks', 'matters'] },
  actor: { id: 'self', role: 'leader' },
  matters: ['own', 'planned', 'idle', 'closed', 'hidden'].map((id) => ({
    id,
    memberIds: id === 'hidden' ? ['other'] : ['self'],
    responsibleId: id === 'idle' ? 'self' : 'other',
    status: id === 'closed' ? 'Закрита' : 'Активна',
  })),
  tasks: [
    {
      id: 'one',
      assigneeId: 'self',
      title: 'Перевірити додатки',
      due: date,
      dueTime: '09:15',
      status: 'Виконано',
    },
    { id: 'two', assigneeId: 'self', title: 'Лист', due: date, dueTime: '09:40' },
    { id: 'three', assigneeId: 'self', title: 'Звіт', due: '2027-01-01' },
    { id: 'team', matterId: 'planned', assigneeId: 'other', title: 'Запит', due: date },
  ],
  hearings: [
    { id: 'h', matterId: 'own', advocateId: 'self', start: at('10:00'), end: at('11:00') },
    { id: 'overlap', advocateId: 'self', start: at('10:15'), end: at('10:30'), automatic: true },
    { id: 'team', matterId: 'own', advocateId: 'other', start: at('09:28'), end: at('14:20') },
    { id: 'hidden', matterId: 'hidden', advocateId: 'other', start: at('09:00'), end: at('14:00') },
    { id: 'bad', advocateId: 'self', start: 'bad' },
  ],
  meetings: [
    { id: 'hotel', creatorId: 'other', participantIds: ['self'], start: at('11:00'), end: at('12:00') },
    {
      id: 'office',
      creatorId: 'other',
      participantIds: [],
      room: 'А',
      start: at('12:00'),
      end: at('13:00'),
    },
    { id: 'late', creatorId: 'self', start: date + 'T16:00', end: date + 'T16:30' },
  ],
});

test('calendar scopes respect Kyiv times, restricted modules and the active member', () => {
  const view = fixture(),
    agenda = dashboardAgenda(view, Date.parse(at('09:50')));
  assert.equal(nextEvent(agenda, 'team').id, 'team');
  assert.equal(nextEvent(agenda, 'mine').id, 'h');
  assert.equal(nextEvent(agenda, 'meetings').id, 'hotel');
  assert.equal(nextEvent(agenda, 'hearings').id, 'team');
  assert.deepEqual(
    agenda.personal.map((e) => e.id),
    ['h', 'overlap', 'hotel', 'late'],
  );
  assert.deepEqual(
    agendaClashes(agenda, 'week').map((p) => [p.a.id, p.b.id]),
    [['h', 'overlap']],
  );
  assert.equal(agendaClashes(dashboardAgenda(view, Date.parse(at('10:30'))), 'month').length, 0);
  view.permissions.modules = [];
  const empty = dashboardAgenda(view, agenda.now);
  assert.equal(nextEvent(empty), undefined);
  assert.deepEqual(empty.mine, []);
});

test('weekly planning crosses years and handles completed, ongoing and overnight items', () => {
  const view = fixture();
  view.meetings.push({
    id: 'night',
    creatorId: 'self',
    start: at('23:00'),
    end: kyivTimestamp('2027-01-01', '02:00'),
  });
  const agenda = dashboardAgenda(view, Date.parse(at('09:50')));
  const days = plannerWeek(agenda, 'mine');
  assert.deepEqual(
    days[0].items.map((e) => e.id),
    ['two', 'h', 'overlap', 'hotel', 'late', 'night'],
  );
  assert.deepEqual(
    days[1].items.map((e) => e.id),
    ['night', 'three'],
  );
  assert.deepEqual(
    plannerWeek(agenda, 'tasks')[0].items.map((e) => e.id),
    ['two'],
  );
  assert.equal(plannerWeek(agenda, 'hearings')[0].items.length, 3);
  assert.equal(days[6].date, '2027-01-06');
  assert.deepEqual(taskProgress(agenda, 'today'), {
    done: 1,
    total: 2,
    remaining: 1,
    late: 1,
    percent: 50,
  });
  assert.equal(taskProgress(agenda, 'week').percent, 33);
  assert.equal(
    nextEvent(dashboardAgenda(view, Date.parse(kyivTimestamp('2027-01-01', '01:00')))).id,
    'night',
  );
});

test('gaps merge overlapping commitments, consider other room bookings and never suggest past time', () => {
  const view = fixture(),
    agenda = dashboardAgenda(view, Date.parse(at('09:02')));
  const intervals = availableIntervals(agenda, { mode: 'half' }, date, ['А', 'Б']);
  assert.deepEqual(
    intervals.map((row) => [clock(row.start), clock(row.end), row.room]),
    [
      ['09:15', '10:00', 'А'],
      ['12:00', '16:00', 'Б'],
      ['16:30', '18:00', 'А'],
    ],
  );
  assert.equal(availableIntervals(agenda, { mode: 'hour', from: 10, to: 17 }).length, 1);
  assert.equal(
    clock(availableIntervals(agenda, { mode: 'long' }, date, ['А'])[0].bookingStart),
    '13:15',
  );
  assert.equal(availableIntervals(agenda, { mode: 'long', to: 15 }, date, ['А'])[0].room, undefined);
  assert.equal(availableIntervals(agenda, { mode: 'long' }, '2027-01-01')[0].duration, 120);
  assert.equal(availableIntervals(dashboardAgenda(view, Date.parse(at('18:01'))), {}).length, 0);
  assert.deepEqual(
    mattersWithoutPlan(view, agenda, 'own').map((m) => m.id),
    ['idle'],
  );
});

test('the upgraded start page does not silently change a saved layout or shortcut order', () => {
  const links = [{ id: 'demo', label: 'Ресурс' }],
    state = {
      dashboardLayouts: {
        self: {
          widgets: [
            { id: 'office', span: 3, height: 252 },
            { id: 'tasks', visible: false },
          ],
          shortcuts: [{ id: 'link.demo', visible: true }],
        },
      },
    };
  const layout = dashboardLayoutFor(state, 'self', links);
  assert.equal(layout.widgets[0].height, 252);
  assert.equal(layout.widgets.find((w) => w.id === 'tasks').visible, false);
  assert.equal(layout.widgets.find((w) => w.id === 'next').visible, false);
  assert.equal(layout.shortcuts[0].id, 'link.demo');
  assert.equal(dashboardLayoutFor(state, 'fresh', links).widgets[1].id, 'next');
  const changed = applyDashboardTemplate(layout, 'court');
  changed.toolbar = [
    'go.tasks',
    'link.demo',
    'create.hearing',
    'create.meeting',
    'unsupported',
    'go.tasks',
    'create.note',
  ];
  changed.widgets[0].accent = 'teal';
  changed.widgets[0].tone = 'tinted';
  const next = dashboardLayoutFor(withDashboardLayout(state, 'self', changed, links), 'self', links);
  assert.deepEqual(next.toolbar, changed.toolbar.slice(0, 4));
  assert.equal(next.widgets[0].span, 8 / 3);
  assert.equal(next.widgets[0].accent, 'teal');
  assert.equal(next.widgets[0].tone, 'tinted');
  assert.deepEqual(next.shortcuts, layout.shortcuts);
  assert.deepEqual(
    dashboardLayoutFor(withDashboardLayout(state, 'self', next, links), 'self', []).toolbar,
    ['go.tasks', 'create.hearing', 'create.meeting'],
  );
});

test('sizes, palettes, filters and shortcuts stay within the catalogue for any role', () => {
  const layout = normalizeDashboardLayout({
    toolbar: ['__proto__', 'create.task', 'create.task'],
    widgets: [
      { id: 'gaps', from: -1, to: 29, accent: 'white;background:red', tone: 'strange' },
      { id: 'next', span: 1.01, mode: 'other' },
      { id: 'shortcuts', shape: 'icons' },
    ],
  });
  assert.equal(layout.widgets[0].from, undefined);
  assert.equal(layout.widgets[0].tone, undefined);
  assert.equal(layout.widgets[0].accent, undefined);
  assert.equal(layout.widgets[1].mode, 'team');
  assert.equal(layout.widgets[2].shape, 'icons');
  assert.deepEqual(layout.toolbar, ['create.task']);
  const shortlist = dashboardShortcuts()
    .filter((o) =>
      supportsDashboardShortcut(o, {
        actor: { role: 'trainee' },
        permissions: { modules: ['matters', 'tasks'] },
      }),
    )
    .map((o) => o.id);
  assert.ok(shortlist.includes('create.task'));
  for (const id of ['create.matter', 'create.note', 'go.pulse', 'create.meeting', 'create.client'])
    assert.ok(!shortlist.includes(id));
  assert.equal(normalizeDashboardLayout(layout).widgets.length, 20);
});

test('templates fit one, two or twelve tracks without overlap and without losing hidden settings', () => {
  for (const name of Object.keys(DASHBOARD_TEMPLATES)) {
    const layout = applyDashboardTemplate(normalizeDashboardLayout(), name);
    assert.equal(new Set(layout.widgets.map((w) => w.id)).size, 20);
    const cards = layout.widgets
      .filter((w) => w.visible)
      .map((w) => ({ ...w, height: w.height || 180 }));
    for (const cols of [1, 2, 12]) {
      const width = cols === 1 ? 354 : cols === 2 ? 660 : 1120,
        slots = dashboardGridSlots(cards, cols, width);
      for (const [i, a] of slots.entries()) {
        assert.ok(a.left >= 0 && a.left + a.width <= width + 0.01);
        for (const b of slots.slice(i + 1))
          assert.ok(
            b.left + b.width <= a.left ||
              a.left + a.width <= b.left ||
              a.top + a.height <= b.top ||
              b.top + b.height <= a.top,
          );
      }
    }
  }
});
