import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { execute } from '../src/core.mjs';
import { allocateServiceHours, hoursLabel, roundMoney } from '../src/billing-math.mjs';
import { billHTML } from '../src/bill-html.mjs';
const data = {
  matterId: 'matter-1',
  clientId: 'client-1',
  entityId: 'entity-1',
  date: '2026-10-03',
  calculationMode: 'total',
  rate: 1500,
  amount: 10000,
  services: [
    { description: 'Документи' },
    { description: 'Представництво' },
    { description: 'Консультація' },
  ],
};
test('one rate and one amount define both documents; services do not change the total', () => {
  let s = execute(initialize(true), 'lawyer-1', { type: 'createBillPair', data });
  for (const b of s.bills) {
    assert.equal(b.total, 10000);
    assert.equal(b.lines.length, 1);
    assert.equal(b.lines[0].hours, 10000 / 1500);
    assert.equal(b.services.length, 3);
  }
  const shown = Number(hoursLabel(10000, 1500).replace(/\s/g, '').replace(',', '.'));
  assert.equal(roundMoney(shown * 1500), 10000);
  s = execute(s, 'lawyer-1', {
    type: 'save',
    table: 'bills',
    id: s.bills[1].id,
    data: { rate: 2000, amount: 12345.67, services: [{ description: 'Правнича допомога' }] },
  });
  assert.ok(s.bills.every((b) => b.total === 12345.67 && b.rate === 2000 && b.services.length === 1));
});
test('automatic and manually fixed service hours preserve the exact overall cents', () => {
  for (const amount of [0, 0.01, 10000, 12345.67]) {
    const rows = allocateServiceHours(data.services, amount, 1500);
    assert.equal(roundMoney(rows.reduce((n, x) => n + x.hours * 1500, 0)), amount);
  }
  const rows = allocateServiceHours(
    [{ description: 'А', fixed: true, hours: 1 }, { description: 'Б' }, { description: 'В' }],
    10000,
    1500,
  );
  assert.equal(rows[0].hours, 1);
  assert.equal(roundMoney(rows.reduce((n, x) => n + x.hours * 1500, 0)), 10000);
  assert.throws(
    () => allocateServiceHours([{ fixed: true, hours: 100 }, {}], 10000, 1500),
    /перевищують/,
  );
  assert.throws(() => allocateServiceHours([{ fixed: true, hours: 1 }], 10000, 1500), /Авто/);
  assert.throws(
    () => execute(initialize(true), 'lawyer-1', { type: 'createBillPair', data: { ...data, rate: 0 } }),
    /Ставка/,
  );
});
test('approved print templates freeze the global calculation and optional service breakdown', () => {
  let s = initialize(true);
  Object.assign(s.entities[0], { taxId: 'DEMO', iban: 'DEMO', signatory: 'DEMO' });
  s = execute(s, 'lawyer-1', { type: 'createBillPair', data: { ...data, distributeHours: true } });
  s = execute(s, 'lawyer-1', { type: 'approveBill', id: s.bills[0].id });
  const b = s.bills[0];
  assert.equal(b.frozen.calculation.amount, 10000);
  assert.equal(b.frozen.calculation.services.length, 3);
  const html = () => billHTML(b, s.entities[0], s.clients[0], s.matters[0]);
  const before = html();
  assert.match(before, /class="global-calculation"/);
  assert.match(before, /class="service-hours"/);
  assert.match(before, /Десять тисяч гривень нуль копійок/);
  b.services[0].description = 'CHANGED';
  b.rate = 1;
  b.amount = 1;
  assert.equal(html(), before);
  const draft = {
    ...b,
    frozen: null,
    services: data.services,
    rate: 1500,
    amount: 10000,
    distributeHours: false,
  };
  assert.match(billHTML(draft, s.entities[0], s.clients[0], s.matters[0]), /class="services"/);
  assert.doesNotMatch(
    billHTML(draft, s.entities[0], s.clients[0], s.matters[0]),
    /class="service-hours"/,
  );
});
