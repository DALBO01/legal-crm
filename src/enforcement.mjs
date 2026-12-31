import { CURRENCIES } from './calculations.mjs';

// A proceeding is a child of one matter. Collection figures are independent
// of the firm's bills and client payments, and travel in a separate envelope.
export const ENFORCEMENT_STATES = [
  'Підготовка',
  'Відкрито',
  'Зупинено',
  'Документ повернуто',
  'Завершено',
];
export const OFFICER_TYPES = ['Державний', 'Приватний'];
const textFields = {
  number: 80,
  courtNumber: 100,
  executor: 250,
  certificate: 100,
  phone: 100,
  email: 254,
  office: 500,
  creditor: 500,
  debtor: 500,
  document: 400,
  issuedBy: 300,
  nextStep: 500,
  notes: 6000,
};
const dates = { opened: 'дата відкриття', documentDate: 'дата документа', controlDate: 'дата контролю' };
export const ENFORCEMENT_FIELDS = [
  'matterId',
  'status',
  'executorType',
  ...Object.keys(textFields),
  ...Object.keys(dates),
  'debt',
];
const invalid = (message) => {
  throw Object.assign(new Error(message), { code: 'INVALID' });
};
export function proceedingNumber(value) {
  return String(value ?? '')
    .trim()
    .toLocaleUpperCase('uk')
    .replace(/^(?:(?:АС)?ВП\s*)?№?\s*/u, '')
    .replace(/\s+/gu, '');
}
function figure(value, label) {
  const raw = String(value ?? '')
    .trim()
    .replace(/[\s\u00a0]/gu, '')
    .replace(',', '.');
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(raw))
    invalid(`Перевірте поле «${label}». Укажіть невід’ємну суму з точністю до копійок.`);
  return Number(raw);
}
export function collectionFigures(value) {
  if (value == null) return null;
  if (
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !['amount', 'received', 'currency'].includes(k))
  )
    invalid('Перевірте дані про стягнення.');
  const { amount, received, currency } = value;
  if (!String(amount ?? '').trim() && !String(received ?? '').trim()) return null;
  const total = figure(amount, 'Сума за документом'),
    paid = String(received ?? '').trim() ? figure(received, 'Стягнуто') : 0;
  if (!CURRENCIES.includes(currency)) invalid('Оберіть валюту провадження.');
  if (paid > total) invalid('Стягнута сума перевищує суму за документом. Перевірте обидва поля.');
  return { amount: total, received: paid, currency };
}
export function remainingDebt(debt) {
  return debt ? (Math.round(debt.amount * 100) - Math.round(debt.received * 100)) / 100 : null;
}
export function validateCollection(value) {
  const clean = collectionFigures(value);
  if (
    clean === null
      ? value !== null
      : clean.amount !== value.amount ||
        clean.received !== value.received ||
        clean.currency !== value.currency
  )
    invalid('Некоректні суми провадження.');
}
export function normalizeProceeding(row) {
  if (!row || typeof row.matterId !== 'string' || !row.matterId || row.matterId.length > 100)
    invalid('Оберіть справу для провадження.');
  for (const [k, max] of Object.entries(textFields)) {
    if (row[k] == null) continue;
    if (typeof row[k] !== 'string' || row[k].length > max)
      invalid('Перевірте текст і довжину полів провадження.');
    row[k] = row[k].trim();
  }
  for (const [k, label] of Object.entries(dates)) {
    if (row[k] === '' || row[k] === undefined) continue;
    const value = row[k];
    if (
      typeof value !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(Date.parse(value)) ||
      new Date(value).toISOString().slice(0, 10) !== value
    )
      invalid(`Перевірте поле «${label}».`);
  }
  row.status ??= 'Відкрито';
  if (!ENFORCEMENT_STATES.includes(row.status)) invalid('Виберіть стан виконавчого провадження.');
  if (
    row.executorType !== undefined &&
    row.executorType !== '' &&
    !OFFICER_TYPES.includes(row.executorType)
  )
    invalid('Виберіть тип виконавця.');
  row.number = proceedingNumber(row.number);
  if (row.number && !/^[\p{L}\p{N}]+(?:[-./][\p{L}\p{N}]+)*$/u.test(row.number))
    invalid('Перевірте номер виконавчого провадження.');
  if (!row.number && (row.status !== 'Підготовка' || !row.document))
    invalid('Укажіть номер ВП. На етапі підготовки достатньо назви або номера виконавчого документа.');
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) invalid('Перевірте пошту виконавця.');
  if (row.phone && !/\d/.test(row.phone)) invalid('Перевірте телефон виконавця.');
  if (Object.hasOwn(row, 'debt')) row.debt = collectionFigures(row.debt);
  return row;
}
export function validateProceeding(row, { base = false } = {}) {
  const keys = [...ENFORCEMENT_FIELDS, 'id', 'creatorId', 'createdAt', 'updatedAt', 'version'];
  if (
    !row ||
    typeof row.id !== 'string' ||
    typeof row.creatorId !== 'string' ||
    typeof row.number !== 'string' ||
    !ENFORCEMENT_STATES.includes(row.status) ||
    !Number.isInteger(row.version) ||
    row.version < 1 ||
    Object.keys(row).some((k) => !keys.includes(k))
  )
    invalid('Некоректна картка провадження.');
  if (Object.hasOwn(row, 'debt')) {
    if (base) invalid('Сума провадження передається окремо.');
    validateCollection(row.debt);
  }
  if (normalizeProceeding({ ...row }).number !== row.number) invalid('Перевірте номер ВП.');
}
