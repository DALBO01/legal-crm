import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, snapshot, resolveContract, contractLabel } from '../src/core.mjs';
import { reportData, reportHTML } from '../src/reports.mjs';
const seed = () => initialize(true, new Date('2026-10-03T12:00:00+03:00'));
const save = (s, actor, table, id, data) => execute(s, actor, { type: 'save', table, id, data });
test('signed framework agreements are shared by a client team and inherited without copying', () => {
  let s = save(seed(), 'lawyer-1', 'clients', 'client-1', {
    frameworkContract: 'РД-1',
    frameworkContractDate: '2026-09-01',
    frameworkContractPath: 'https://example.invalid/test.pdf',
  });
  s = save(s, 'lawyer-1', 'matters', 'matter-1', {
    judge: 'Суддя 01',
    court: 'Тестовий суд',
    courtNumber: '910/123/26',
    contractMode: 'client',
    contractClientId: 'client-1',
  });
  assert.equal(resolveContract(s, s.matters[0]).number, 'РД-1');
  assert.match(contractLabel(resolveContract(s, s.matters[0])), /01.09.2026/);
  s = save(s, 'lawyer-1', 'clients', 'client-1', { frameworkContract: 'РД-2' });
  assert.equal(resolveContract(s, s.matters[0]).number, 'РД-2');
  s = save(s, 'lawyer-1', 'matters', 'matter-1', {
    contractMode: 'matter',
    contract: 'СД-1',
    contractDate: '2026-10-02',
    contractPath: 'https://example.invalid/contract.pdf',
  });
  assert.equal(resolveContract(s, s.matters[0]).number, 'СД-1');
  const unrelated = snapshot(s, 'lead-2');
  assert.equal(Object.hasOwn(unrelated.clients[0], 'frameworkContractPath'), false);
  for (const field of [
    'contractMode',
    'contractDate',
    'contractPath',
    'contractClientId',
    'resolvedContract',
  ])
    assert.equal(Object.hasOwn(unrelated.matters[0], field), false, field);
  assert.throws(
    () => save(s, 'lead-2', 'clients', 'client-1', { frameworkContractDate: '2026-10-03' }),
    /залученим/,
  );
  assert.throws(
    () => save(s, 'lead-2', 'matters', 'matter-1', { contractDate: '2026-10-03' }),
    /Фінансові/,
  );
  assert.throws(
    () => save(s, 'lawyer-1', 'matters', 'matter-1', { contractDate: '2026-02-30' }),
    /дату/,
  );
  assert.throws(
    () =>
      save(s, 'lawyer-1', 'matters', 'matter-1', {
        contractMode: 'client',
        contractClientId: 'client-3',
      }),
    /клієнту цієї справи/,
  );
});
test('client reports cover all accessible cases and never reveal another team finances', () => {
  const s = seed();
  s.matters[2].clientIds = ['client-1'];
  s.matters[2].judge = 'Чужий суддя';
  s.payments.push({
    id: 'private-payment',
    matterId: 'matter-3',
    date: '2026-10-03',
    amount: 99991,
    currency: 'UAH',
    kind: 'payment',
  });
  s.clients[0].frameworkContract = 'FRAMEWORK SECRET';
  s.clients[0].frameworkContractDate = '2026-09-01';
  const lawyer = reportData(s, 'lawyer-1', { scope: 'client', id: 'client-1', includeFinance: true });
  assert.deepEqual(
    lawyer.matters.map((m) => m.id),
    ['matter-1'],
  );
  const leader = reportData(s, 'lead-1', {
    scope: 'client',
    id: 'client-1',
    includeFinance: true,
    includeCourtDetails: true,
  });
  assert.equal(leader.matters.length, 2);
  assert.equal(leader.matters[1].finance, null);
  assert.equal(leader.matters[1].contract, null);
  const html = reportHTML(leader);
  assert.ok(!html.includes('99991'));
  assert.ok(!html.includes('60 000'));
  assert.ok(html.includes('Чужий суддя'));
  assert.throws(() => reportData(s, 'lawyer-1', { scope: 'matter', id: 'matter-3' }), /доступних/);
  assert.throws(() => reportData(s, 'reception', { scope: 'client', id: 'client-1' }), /Рецепція/);
});
test('report periods use Kyiv event dates and notes/finances are opt-in', () => {
  const s = seed();
  s.matters[0].description = 'INTERNAL SECRET';
  s.hearings[0].start = '2026-10-02T22:30:00Z';
  let r = reportData(s, 'lawyer-1', {
    scope: 'matter',
    id: 'matter-1',
    from: '2026-10-03',
    to: '2026-10-03',
  });
  assert.equal(r.matters[0].hearings.length, 1);
  assert.equal(r.matters[0].work.length, 0);
  assert.equal(r.matters[0].finance, null);
  assert.ok(!reportHTML(r).includes('INTERNAL SECRET'));
  r = reportData(s, 'lawyer-1', {
    scope: 'matter',
    id: 'matter-1',
    includeNotes: true,
    includeFinance: true,
  });
  assert.ok(reportHTML(r).includes('INTERNAL SECRET'));
  assert.ok(r.matters[0].finance);
  assert.throws(
    () =>
      reportData(s, 'lawyer-1', {
        scope: 'matter',
        id: 'matter-1',
        from: '2026-10-04',
        to: '2026-10-03',
      }),
    /період/,
  );
});
test('exported reports escape text and omit document paths', () => {
  const s = seed();
  s.matters[0].judge = '<script>doBad()</script>';
  s.matters[0].contractMode = 'matter';
  s.matters[0].contractPath = 'https://example.invalid/SECRET_PATH';
  s.documents.push({
    id: 'doc-1',
    matterId: 'matter-1',
    name: 'Договір <unsafe>',
    date: '2026-10-03',
    path: 'https://example.invalid/PRIVATE_FILE',
    financial: false,
  });
  const r = reportData(s, 'lawyer-1', { scope: 'matter', id: 'matter-1', includeDocuments: true });
  const html = reportHTML(r);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
  assert.ok(!JSON.stringify(r).includes('SECRET_PATH'));
  assert.ok(!JSON.stringify(r).includes('PRIVATE_FILE'));
});

const entry = (id, type, title, occurredOn, recordedAt, extra = {}) => ({
  id,
  type,
  title,
  occurredOn,
  recordedAt,
  actorId: 'lawyer-1',
  ...extra,
});
test('client reports include only active roadmap stages and actions from accessible cases', () => {
  const s = seed(),
    m = s.matters[0];
  s.matters[2].clientIds = ['client-1'];
  m.stage = 'Подано відповідь на відзив';
  m.roadmap = [
    entry('baseline', 'stage', 'Первісна стадія', null, null, { baseline: true, actorId: null }),
    entry('old-stage', 'stage', 'Помилковий етап', null, '2026-10-01T10:00:00Z', {
      voidedAt: '2026-10-02T10:00:00Z',
      voidedBy: 'lawyer-1',
    }),
    entry('stage', 'stage', m.stage, null, '2026-10-03T10:00:00Z'),
    entry('old-action', 'action', 'Помилкова дія', '2026-10-01', '2026-10-01T10:00:00Z', {
      voidedAt: '2026-10-02T10:00:00Z',
      voidedBy: 'lawyer-1',
    }),
    entry('action', 'action', 'Підготовлено й подано докази', '2026-10-02', '2026-10-03T11:00:00Z', {
      note: 'INTERNAL ROADMAP COMMENT',
    }),
  ];
  s.matters[2].roadmap = [
    entry('private', 'action', 'OTHER TEAM ACTION', '2026-10-02', '2026-10-03T11:00:00Z'),
  ];
  const r = reportData(s, 'lawyer-1', { scope: 'client', id: 'client-1', includeRoadmap: true });
  assert.deepEqual(
    r.matters[0].roadmap.map((e) => e.title),
    ['Первісна стадія', 'Підготовлено й подано докази', m.stage],
  );
  const html = reportHTML(r);
  assert.ok(html.includes('Хід справи — етапи та виконані дії'));
  assert.ok(html.includes('Дату не зафіксовано'));
  assert.ok(html.includes('Відмітка етапу'));
  assert.ok(!html.includes('Помилков'));
  assert.ok(!html.includes('OTHER TEAM ACTION'));
  assert.ok(!JSON.stringify(r).includes('INTERNAL ROADMAP COMMENT'));
  assert.deepEqual(Object.keys(r.matters[0].roadmap[1]).sort(), ['day', 'title', 'type']);
});

test('roadmap report dates distinguish performed actions from the date a stage was recorded', () => {
  const s = seed(),
    m = s.matters[0];
  m.stage = 'Подано відзив';
  m.roadmap = [
    entry('baseline', 'stage', 'Етап без дати', null, null, { baseline: true, actorId: null }),
    entry('stage', 'stage', m.stage, null, '2026-10-02T22:30:00Z'),
    entry('action-in', 'action', 'Дія третього жовтня', '2026-10-03', '2026-10-09T09:00:00Z'),
    entry('action-out', 'action', 'Дія другого жовтня', '2026-10-02', '2026-10-03T09:00:00Z'),
  ];
  const r = reportData(s, 'lawyer-1', {
    scope: 'matter',
    id: m.id,
    from: '2026-10-03',
    to: '2026-10-03',
  });
  assert.deepEqual(r.matters[0].roadmap, [
    { type: 'stage', title: m.stage, day: '2026-10-03' },
    { type: 'action', title: 'Дія третього жовтня', day: '2026-10-03' },
  ]);
  assert.ok(!reportHTML(r).includes('Етап без дати'));
  assert.ok(!reportHTML(r).includes('Дія другого жовтня'));
});

test('roadmap is optional and an undated legacy stage never receives an invented report date', () => {
  const s = seed(),
    m = s.matters[0];
  delete m.roadmap;
  const all = reportData(s, 'lawyer-1', { scope: 'matter', id: m.id });
  assert.deepEqual(all.matters[0].roadmap, [{ type: 'stage', title: m.stage, day: null }]);
  const period = reportData(s, 'lawyer-1', { scope: 'matter', id: m.id, to: '2026-10-03' });
  assert.deepEqual(period.matters[0].roadmap, []);
  const excluded = reportData(s, 'lawyer-1', { scope: 'matter', id: m.id, includeRoadmap: false });
  assert.equal(excluded.matters[0].roadmap, null);
  assert.ok(!reportHTML(excluded).includes('Хід справи — етапи та виконані дії'));
});

test('roadmap report escapes titles and does not export technical authors, notes or case scratch text', () => {
  const s = seed(),
    m = s.matters[0];
  m.workingNotes = 'PRIVATE SCRATCH TEXT';
  m.roadmap = [
    entry('action', 'action', 'Дія <img src=x onerror=bad()>', '2026-10-03', '2026-10-03T10:00:00Z', {
      actorId: 'TECHNICAL_AUTHOR_ID',
      note: 'INTERNAL COMMENT',
    }),
  ];
  const r = reportData(s, 'lawyer-1', { scope: 'matter', id: m.id, includeNotes: true });
  const html = reportHTML(r);
  assert.ok(html.includes('&lt;img'));
  assert.ok(!html.includes('<img'));
  assert.ok(!JSON.stringify(r).includes('TECHNICAL_AUTHOR_ID'));
  assert.ok(!JSON.stringify(r).includes('INTERNAL COMMENT'));
  assert.ok(!JSON.stringify(r).includes('PRIVATE SCRATCH TEXT'));
});

test('client report starts with one client and current case status, then adds only selected sections', () => {
  const s = seed(),
    m = s.matters[0];
  m.clientIds.push('client-2');
  m.description = 'OPERATIONAL DESCRIPTION';
  m.judge = 'INTERNAL JUDGE DETAIL';
  m.contract = 'CONTRACT SECRET';
  s.clients[0].frameworkContract = 'FRAMEWORK SECRET';
  s.tasks[0].title = 'PRIVATE TASK';
  s.timeEntries[0].description = 'WORK SECRET';
  s.meetings[0].participants = 'PRIVATE PARTICIPANTS';
  s.meetings[0].matterId = m.id;
  m.roadmap = [entry('internal', 'action', 'INTERNAL ACTION', '2026-10-03', '2026-10-03T11:00:00Z')];
  const defaults = reportData(s, 'lawyer-1', { scope: 'client', id: 'client-1' });
  assert.deepEqual(defaults.matters[0].clients, [s.clients[0].name]);
  assert.equal(defaults.matters[0].stage, m.stage);
  assert.equal(defaults.frameworkContract, null);
  const hidden = [
    'OPERATIONAL DESCRIPTION',
    'INTERNAL JUDGE DETAIL',
    'PRIVATE TASK',
    'WORK SECRET',
    'PRIVATE PARTICIPANTS',
    'INTERNAL ACTION',
    'CONTRACT SECRET',
    'FRAMEWORK SECRET',
    s.clients[1].name,
  ];
  for (const phrase of hidden) {
    assert.ok(!JSON.stringify(defaults).includes(phrase), phrase);
    assert.ok(!reportHTML(defaults).includes(phrase), phrase);
  }
  const work = reportData(s, 'lawyer-1', { scope: 'client', id: 'client-1', includeWork: true });
  assert.match(reportHTML(work), /WORK SECRET/);
  assert.doesNotMatch(reportHTML(work), /PRIVATE PARTICIPANTS|FRAMEWORK SECRET|PRIVATE TASK/);
});
