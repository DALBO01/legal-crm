import { initialize } from './fixtures.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { amountInWords } from '../src/amount-words.mjs';
import { billHTML } from '../src/bill-html.mjs';

test('Ukrainian amounts agree with units, teens and feminine thousands', () => {
  const cases = [
    [0, 'Нуль гривень нуль копійок'],
    [1.01, 'Одна гривня одна копійка'],
    [2.02, 'Дві гривні дві копійки'],
    [5.05, 'П’ять гривень п’ять копійок'],
    [11.11, 'Одинадцять гривень одинадцять копійок'],
    [14.14, 'Чотирнадцять гривень чотирнадцять копійок'],
    [21.21, 'Двадцять одна гривня двадцять одна копійка'],
    [22.22, 'Двадцять дві гривні двадцять дві копійки'],
    [25.25, 'Двадцять п’ять гривень двадцять п’ять копійок'],
    [2000, 'Дві тисячі гривень нуль копійок'],
    [11000, 'Одинадцять тисяч гривень нуль копійок'],
    [21021.02, 'Двадцять одна тисяча двадцять одна гривня дві копійки'],
    [1000001.01, 'Один мільйон одна гривня одна копійка'],
    [2001000000, 'Два мільярди один мільйон гривень нуль копійок'],
    [1000000000000, 'Один трильйон гривень нуль копійок'],
  ];
  for (const [amount, expected] of cases) assert.equal(amountInWords(amount), expected);
});
test('dollar/euro endings and fractions use the same rounding as the displayed amount', () => {
  assert.equal(amountInWords(1.01, 'USD'), 'Один долар США один цент');
  assert.equal(amountInWords(2.02, 'USD'), 'Два долари США два центи');
  assert.equal(amountInWords(12.12, 'USD'), 'Дванадцять доларів США дванадцять центів');
  assert.equal(amountInWords(2.02, 'EUR'), 'Два євро два євроценти');
  assert.equal(amountInWords(5.15, 'EUR'), 'П’ять євро п’ятнадцять євроцентів');
  assert.equal(amountInWords(99.999), 'Сто гривень нуль копійок');
  assert.equal(amountInWords(1.005), 'Одна гривня одна копійка');
  for (const amount of [NaN, Infinity, -1, Number.MAX_VALUE])
    assert.throws(() => amountInWords(amount), RangeError);
  assert.throws(() => amountInWords(1, 'GBP'), RangeError);
});
test('both draft and approved invoice/act HTML include the total in parentheses', () => {
  const s = initialize(true),
    entity = s.entities[0],
    client = s.clients[0],
    matter = s.matters[0];
  for (const kind of ['invoice', 'act'])
    for (const status of ['Чернетка', 'Затверджено']) {
      const b = {
        kind,
        status,
        date: '2026-10-03',
        currency: 'UAH',
        total: 2500.21,
        lines: [{ description: 'Послуги', hours: 1, rate: 2500.21 }],
      };
      if (status === 'Затверджено')
        b.frozen = { entity, client, matter, lines: b.lines, template: 'Документ', footer: '' };
      assert.ok(
        billHTML(b, entity, client, matter).includes(
          '(Дві тисячі п’ятсот гривень двадцять одна копійка)',
        ),
      );
    }
});
