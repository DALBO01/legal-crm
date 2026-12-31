import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execute, snapshot } from '../src/core.mjs';

const data = {
  matterId: 'matter-1',
  clientId: 'client-1',
  entityId: 'entity-1',
  date: '2026-10-28',
  lines: [{ description: 'Правнича допомога', hours: 2, rate: 1250 }],
  timeIds: ['time-1'],
};
const fixture = () => {
  let s = initialize(true);
  s = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'payments',
    data: {
      matterId: 'matter-1',
      date: '2026-10-28',
      amount: 500,
      currency: 'UAH',
      kind: 'payment',
      description: 'Тестова оплата',
    },
  });
  s = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'timeEntries',
    data: {
      matterId: 'matter-1',
      date: '2026-10-28',
      description: 'Тестовий запис роботи',
      hours: 2,
      rate: 1250,
      userId: 'lawyer-1',
    },
  });
  return execute(s, 'lawyer-1', {
    type: 'createBillPair',
    data: { ...data, timeIds: [s.lastResult.id] },
  });
};
const remove = (s, b, paired = false) =>
  execute(s, 'lawyer-1', {
    type: 'remove',
    table: 'bills',
    id: b.id,
    version: b.version,
    data: { paired, pairedVersion: s.bills.find((x) => x.id === b.pairedBillId)?.version },
  });

test('erroneous invoice and act drafts can be removed together atomically and restored individually', () => {
  const original = fixture(),
    [invoice, act] = original.bills,
    removed = remove(original, invoice, true);
  assert.ok(original.payments.length > 0);
  assert.ok(original.timeEntries.length > 0);
  assert.equal(original.bills.length, 2);
  assert.equal(removed.bills.length, 0);
  assert.equal(removed.trash.length, 2);
  assert.equal(removed.lastResult.count, 2);
  assert.deepEqual(removed.lastResult.ids, [invoice.id, act.id]);
  assert.deepEqual(removed.payments, original.payments);
  assert.deepEqual(removed.timeEntries, original.timeEntries);
  assert.deepEqual(removed.entities, original.entities);
  const rows = snapshot(removed, 'lawyer-1').trash;
  assert.ok(rows.some((x) => x.name.startsWith('Рахунок')));
  assert.ok(rows.some((x) => x.name.startsWith('Акт')));
  let restored = removed;
  for (const item of removed.trash)
    restored = execute(restored, 'lawyer-1', { type: 'restore', id: item.id });
  assert.equal(restored.bills.length, 2);
  assert.equal(restored.trash.length, 0);
  assert.equal(restored.bills.find((x) => x.id === invoice.id).pairedBillId, act.id);
  assert.equal(restored.bills.find((x) => x.id === act.id).pairedBillId, invoice.id);
});
test('removing only one draft preserves its sibling and never rewrites financial records', () => {
  const original = fixture(),
    [invoice, act] = original.bills,
    removed = remove(original, act);
  assert.deepEqual(removed.bills, [invoice]);
  assert.equal(removed.trash.length, 1);
  assert.equal(removed.trash[0].record.id, act.id);
  assert.deepEqual(removed.payments, original.payments);
  assert.deepEqual(removed.timeEntries, original.timeEntries);
});
test('approved invoice remains immutable and removal requires explicit second confirmation', () => {
  let s = fixture();
  const [invoice, act] = s.bills;
  s.entities[0].taxId = 'TEST';
  s.entities[0].iban = 'TEST';
  s.entities[0].signatory = 'TEST';
  s = execute(s, 'lawyer-1', { type: 'approveBill', id: invoice.id });
  const approved = s.bills.find((x) => x.id === invoice.id),
    view = snapshot(s, 'lawyer-1');
  assert.equal(view.bills.find((x) => x.id === invoice.id).canDelete, true);
  assert.equal(view.bills.find((x) => x.id === act.id).canDelete, true);
  assert.equal(view.bills.find((x) => x.id === act.id).canDeletePair, true);
  assert.throws(
    () => remove(s, approved),
    (e) => e.code === 'CONFIRM_APPROVED',
  );
  assert.throws(
    () =>
      remove(
        s,
        s.bills.find((x) => x.id === act.id),
        true,
      ),
    (e) => e.code === 'CONFIRM_APPROVED',
  );
  assert.throws(
    () =>
      execute(s, 'lawyer-1', {
        type: 'save',
        table: 'bills',
        id: approved.id,
        version: approved.version,
        data: { date: '2026-10-30' },
      }),
    (e) => e.code === 'IMMUTABLE',
  );
  const removed = remove(
    s,
    s.bills.find((x) => x.id === act.id),
  );
  assert.deepEqual(removed.bills, [approved]);
  assert.equal(removed.entities[0].invoiceNext, s.entities[0].invoiceNext);
});
test('approved documents can be removed together and restored byte-for-byte with numbers, frozen data and payments intact', () => {
  let s = fixture();
  s.entities[0].taxId = 'TEST';
  s.entities[0].iban = 'TEST';
  s.entities[0].signatory = 'TEST';
  for (const b of s.bills) s = execute(s, 'lawyer-1', { type: 'approveBill', id: b.id });
  const original = structuredClone(s),
    [invoice, act] = s.bills;
  assert.throws(
    () =>
      execute(s, 'lawyer-1', {
        type: 'remove',
        table: 'bills',
        id: invoice.id,
        data: { confirmApproved: true },
      }),
    (e) => e.code === 'VERSION',
  );
  assert.throws(
    () =>
      execute(s, 'lawyer-1', {
        type: 'remove',
        table: 'bills',
        id: invoice.id,
        version: invoice.version,
        data: { paired: true, confirmApproved: true },
      }),
    (e) => e.code === 'VERSION',
  );
  s = execute(s, 'lawyer-1', {
    type: 'remove',
    table: 'bills',
    id: invoice.id,
    version: invoice.version,
    data: { paired: true, pairedVersion: act.version, confirmApproved: true },
  });
  assert.equal(s.bills.length, 0);
  assert.equal(s.trash.length, 2);
  assert.deepEqual(s.entities, original.entities);
  assert.deepEqual(s.payments, original.payments);
  assert.deepEqual(s.timeEntries, original.timeEntries);
  for (const item of [...s.trash]) s = execute(s, 'lawyer-1', { type: 'restore', id: item.id });
  for (const b of original.bills)
    assert.deepEqual(
      s.bills.find((x) => x.id === b.id),
      b,
    );
  assert.deepEqual(s.entities, original.entities);
  assert.deepEqual(s.payments, original.payments);
});
test('approved removal still rejects missing finance access, read-only grants, stale versions and partial pair deletion', () => {
  let s = fixture();
  Object.assign(s.entities[0], { taxId: 'TEST', iban: 'TEST', signatory: 'TEST' });
  for (const b of s.bills) s = execute(s, 'lawyer-1', { type: 'approveBill', id: b.id });
  const [b, paired] = s.bills;
  const request = {
    type: 'remove',
    table: 'bills',
    id: b.id,
    version: b.version,
    data: { confirmApproved: true, paired: true, pairedVersion: paired.version },
  };
  for (const actor of ['lead-2', 'lawyer-2', 'reception'])
    assert.throws(
      () => execute(s, actor, request),
      (e) => e.code === 'ACCESS',
    );
  const trainee = {
    id: 'approved-trainee',
    name: 'Стажер',
    role: 'trainee',
    active: true,
    creatorId: 'lawyer-1',
    modules: ['bills', 'matters'],
    matterAccess: [{ matterId: 'matter-1', write: false, finance: true }],
  };
  s.users.push(trainee);
  assert.equal(snapshot(s, trainee.id).bills[0].canDelete, false);
  assert.throws(
    () => execute(s, trainee.id, request),
    (e) => e.code === 'ACCESS',
  );
  assert.throws(
    () => execute(s, 'lawyer-1', { ...request, version: 1 }),
    (e) => e.code === 'VERSION',
  );
  assert.throws(
    () => execute(s, 'lawyer-1', { ...request, data: { ...request.data, pairedVersion: 1 } }),
    (e) => e.code === 'VERSION',
  );
  assert.equal(s.bills.length, 2);
  assert.equal(s.trash.length, 0);
});
test('an archived approved number stays reserved locally even if the next counter was reset', () => {
  let s = fixture();
  Object.assign(s.entities[0], { taxId: 'TEST', iban: 'TEST', signatory: 'TEST' });
  s = execute(s, 'lawyer-1', { type: 'approveBill', id: s.bills[0].id });
  const b = s.bills[0];
  s = execute(s, 'lawyer-1', {
    type: 'remove',
    table: 'bills',
    id: b.id,
    version: b.version,
    data: { confirmApproved: true },
  });
  s.entities[0].invoiceNext = 1;
  s = execute(s, 'lawyer-1', { type: 'createBillPair', data });
  const next = s.bills.find((x) => x.id === s.lastResult.id);
  s = execute(s, 'lawyer-1', { type: 'approveBill', id: next.id });
  assert.notEqual(s.bills.find((x) => x.id === next.id).number, b.number);
  s = execute(s, 'lawyer-1', { type: 'restore', id: s.trash[0].id });
  assert.equal(s.bills.find((x) => x.id === b.id).number, b.number);
});
test('delete checks financial access, read-only trainee grants, and versions before either paired record changes', () => {
  const s = fixture(),
    b = s.bills[0];
  for (const actor of ['lead-2', 'lawyer-2', 'reception'])
    assert.throws(
      () => execute(s, actor, { type: 'remove', table: 'bills', id: b.id, data: { paired: true } }),
      (e) => e.code === 'ACCESS',
    );
  const changed = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'bills',
    id: b.id,
    version: 1,
    data: { date: '2026-10-29' },
  });
  assert.throws(
    () => remove(changed, b, true),
    (e) => e.code === 'VERSION',
  );
  assert.throws(
    () =>
      execute(s, 'lawyer-1', {
        type: 'remove',
        table: 'bills',
        id: b.id,
        version: 1,
        data: { paired: true, pairedVersion: 99 },
      }),
    (e) => e.code === 'VERSION',
  );
  assert.equal(s.bills.length, 2);
  assert.equal(s.trash.length, 0);
  const trainee = {
      id: 'bill-trainee',
      name: 'Тестовий стажер',
      role: 'trainee',
      active: true,
      creatorId: 'lawyer-1',
      modules: ['bills', 'matters'],
      matterAccess: [{ matterId: 'matter-1', write: false, finance: true }],
    },
    restricted = { ...s, users: [...s.users, trainee] };
  assert.equal(snapshot(restricted, trainee.id).bills[0].canDelete, false);
  assert.throws(
    () => execute(restricted, trainee.id, { type: 'remove', table: 'bills', id: b.id }),
    (e) => e.code === 'ACCESS',
  );
});
test('pair removal refuses a missing or unrelated sibling instead of deleting partially', () => {
  const s = fixture(),
    b = s.bills[0],
    broken = { ...s, bills: [{ ...b, pairedBillId: 'missing' }, s.bills[1]] };
  assert.throws(() => remove(broken, broken.bills[0], true), /Пов’язаний документ/);
  assert.equal(broken.bills.length, 2);
  assert.equal(broken.trash.length, 0);
});
test('restoring a draft keeps the current linked financial data and its independent date, including an approved sibling', () => {
  let s = fixture();
  const [invoice, act] = s.bills;
  s = remove(s, act);
  s = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'bills',
    id: invoice.id,
    version: 1,
    data: {
      lines: [{ description: 'Уточнена правнича допомога', hours: 3, rate: 2500 }],
      period: 'Листопад',
    },
  });
  s.entities[0].taxId = 'TEST';
  s.entities[0].iban = 'TEST';
  s.entities[0].signatory = 'TEST';
  s = execute(s, 'lawyer-1', { type: 'approveBill', id: invoice.id });
  const approved = structuredClone(s.bills[0]);
  s = execute(s, 'lawyer-1', { type: 'restore', id: s.trash[0].id });
  const restored = s.bills.find((x) => x.id === act.id);
  assert.equal(restored.total, 7500);
  assert.equal(restored.period, 'Листопад');
  assert.equal(restored.date, act.date);
  assert.equal(restored.status, 'Чернетка');
  assert.deepEqual(
    s.bills.find((x) => x.id === invoice.id),
    approved,
  );
});
