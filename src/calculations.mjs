export const CURRENCIES = ['UAH', 'USD', 'EUR'];
export const CURRENCY_OPTIONS = [
  ['UAH', '₴ · Гривня'],
  ['USD', '$ · Долар США'],
  ['EUR', '€ · Євро'],
];
export function currencyHistoryLocked(state, matter) {
  return (
    ['payments', 'bills', 'timeEntries'].some((table) =>
      state[table]?.some((row) => row.matterId === matter.id),
    ) || !!matter.feeTransfers?.length
  );
}
// Percentage agreements follow the case denomination. Fixed commitments and
// recorded transactions retain their original currency and are never relabelled.
export function withMatterCurrency(state, previous, next) {
  if (!previous?.currency || previous.currency === next.currency) return next;
  if (currencyHistoryLocked(state, previous))
    throw Object.assign(
      new Error(
        'У справі вже є оплати, виплати, рахунки або облік часу. Зміна валюти потребує окремого перерахунку цих записів. Оплату в іншій валюті можна внести з курсом.',
      ),
      { code: 'CURRENCY_HISTORY' },
    );
  return {
    ...next,
    ...(next.feeAllocations
      ? {
          feeAllocations: next.feeAllocations.map((a) =>
            a.mode === 'percent' ? { ...a, currency: next.currency } : a,
          ),
        }
      : {}),
  };
}
export const FINANCE_FIELDS = [
  'quoted',
  'agreed',
  'rate',
  'currency',
  'contract',
  'contractMode',
  'contractDate',
  'contractClientId',
  'entityId',
  'paymentDueDate',
  'feeAllocations',
  'feeTransfers',
];
export const NEW_FINANCE_FIELDS = ['paymentDueDate', 'feeAllocations', 'feeTransfers'];
export const cents = (value) => Math.round(Number(value) * 100);
const money = (value) => cents(value) / 100;
const fail = (message) => {
  throw new Error(message);
};
const validDay = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
const validAmount = (value, positive = false) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  Number.isSafeInteger(cents(value)) &&
  value >= (positive ? 0.01 : 0) &&
  value <= 1e12;

export function paymentCredit(payment, matter) {
  if (payment.caseCurrency === matter.currency && Number.isFinite(payment.caseAmount))
    return money(payment.caseAmount);
  return payment.currency === matter.currency ? money(payment.amount) : 0;
}
export function paymentBalance(payments, matter) {
  const paidCents = payments
      .filter((p) => p.matterId === matter.id)
      .reduce((sum, p) => sum + (p.kind === 'refund' ? -1 : 1) * cents(paymentCredit(p, matter)), 0),
    paid = paidCents / 100;
  if (matter.agreed == null) return { paid, remaining: null, status: 'Сума не погоджена' };
  const remaining = (cents(matter.agreed) - paidCents) / 100;
  return {
    paid,
    remaining,
    status:
      matter.agreed === 0 && paid === 0
        ? 'Безоплатно'
        : remaining < 0
          ? 'Переплата'
          : remaining === 0
            ? 'Оплачено'
            : paid > 0
              ? 'Частково оплачено'
              : 'Очікує оплати',
  };
}
export function normalizePayment(record, matter) {
  if (!CURRENCIES.includes(record.currency)) fail('Валюта оплати має бути UAH, USD або EUR.');
  const r = { ...record, amount: money(record.amount) };
  if (!validAmount(r.amount, true) || !['payment', 'refund'].includes(r.kind))
    fail('Перевірте суму й тип оплати.');
  if (r.currency !== matter.currency) {
    const rate = Number(r.exchangeRate);
    if (!Number.isFinite(rate) || rate <= 0 || rate > 1e8)
      fail('Валюта оплати відрізняється від валюти справи. Вкажіть курс цієї операції.');
    r.exchangeRate = rate;
    r.caseAmount = money(r.amount * rate);
  } else {
    delete r.exchangeRate;
    r.caseAmount = r.amount;
  }
  if (!validAmount(r.caseAmount, true)) fail('Сума у валюті справи завелика або менша за одну копійку.');
  r.caseCurrency = matter.currency;
  return r;
}
export function allocationTotals(matter, allocation, paid) {
  const percent = allocation.mode === 'percent',
    forecast = percent
      ? matter.agreed == null
        ? null
        : Math.round((cents(matter.agreed) * Math.round(allocation.percent * 100)) / 10000) / 100
      : allocation.amount;
  const earned = percent
    ? Math.round((cents(Math.max(0, paid)) * Math.round(allocation.percent * 100)) / 10000) / 100
    : allocation.amount;
  const transfers = (matter.feeTransfers || []).filter(
    (t) => t.allocationId === allocation.id && !t.voidedAt,
  );
  const transferred = transfers.reduce((sum, t) => sum + cents(t.amount), 0) / 100;
  return {
    forecast,
    earned,
    transferred,
    remaining: money(earned - transferred),
    currency: allocation.currency || matter.currency,
  };
}
export function settlementPreview(totals) {
  const target = totals.earned,
    remaining = money(target - totals.transferred);
  return { target, remaining, complete: target > 0 && remaining <= 0 };
}
export function validateMatterFinance(matter) {
  if (matter.paymentDueDate && !validDay(matter.paymentDueDate)) fail('Перевірте строк оплати.');
  const allocations = matter.feeAllocations || [],
    transfers = matter.feeTransfers || [];
  if (
    !Array.isArray(allocations) ||
    allocations.length > 200 ||
    !Array.isArray(transfers) ||
    transfers.length > 5000
  )
    fail('Некоректний журнал взаєморозрахунків.');
  const ids = new Set();
  let totalPercent = 0;
  for (const a of allocations) {
    if (
      !a ||
      typeof a.id !== 'string' ||
      !a.id ||
      ids.has(a.id) ||
      !['lawyer', 'external'].includes(a.payeeType) ||
      !['fixed', 'percent'].includes(a.mode) ||
      !CURRENCIES.includes(a.currency)
    )
      fail('Некоректна домовленість про виплату.');
    ids.add(a.id);
    if (
      (a.payeeType === 'lawyer' && (typeof a.lawyerId !== 'string' || !a.lawyerId)) ||
      (a.payeeType === 'external' &&
        (typeof a.payeeName !== 'string' || !a.payeeName.trim() || a.payeeName.length > 160))
    )
      fail('Вкажіть отримувача виплати.');
    if (typeof a.reason !== 'string' || a.reason.length > 1000) fail('Перевірте підставу виплати.');
    if (a.mode === 'percent') {
      if (
        !validAmount(a.percent, true) ||
        a.percent > 100 ||
        Math.abs(a.percent * 100 - Math.round(a.percent * 100)) > 1e-6 ||
        a.currency !== matter.currency
      )
        fail('Відсоток має бути від 0,01 до 100 у валюті справи.');
      totalPercent += Math.round(a.percent * 100);
    } else if (!validAmount(a.amount, true)) fail('Перевірте фіксовану суму виплати.');
  }
  if (totalPercent > 10000) fail('Сума відсоткових часток у справі перевищує 100%.');
  const transferIds = new Set();
  for (const t of transfers) {
    if (!t || typeof t !== 'object') fail('Некоректний запис фактичної виплати.');
    const a = allocations.find((a) => a.id === t.allocationId);
    if (
      !t ||
      typeof t.id !== 'string' ||
      !t.id ||
      transferIds.has(t.id) ||
      !a ||
      t.currency !== a.currency ||
      !validAmount(t.amount, true) ||
      !validDay(t.date) ||
      typeof t.note !== 'string' ||
      t.note.length > 1000
    )
      fail('Некоректний запис фактичної виплати.');
    if (
      t.voidedAt !== undefined &&
      (typeof t.voidedAt !== 'string' ||
        !Number.isFinite(Date.parse(t.voidedAt)) ||
        typeof t.voidedBy !== 'string')
    )
      fail('Некоректне скасування виплати.');
    transferIds.add(t.id);
  }
  return matter;
}

// Called only after the domain has checked financial access and the matter version.
export function applyFinanceAction(
  matter,
  type,
  data,
  users,
  actorId,
  { now = new Date().toISOString(), id = () => crypto.randomUUID(), paid = 0 } = {},
) {
  const next = structuredClone(matter);
  next.feeAllocations ??= [];
  next.feeTransfers ??= [];
  if (type === 'setFeeAllocation') {
    const old = data.allocationId ? next.feeAllocations.find((a) => a.id === data.allocationId) : null;
    if (data.allocationId && !old) fail('Домовленість уже видалено. Оновіть розрахунки.');
    const hasTransfers = old && next.feeTransfers.some((t) => t.allocationId === old.id);
    if (
      hasTransfers &&
      ['payeeType', 'lawyerId', 'payeeName', 'advocateId', 'currency', 'mode'].some(
        (k) => String(data[k] || '') !== String(old[k] || ''),
      )
    )
      fail(
        'Отримувача, тип і валюту домовленості з виплатами змінювати не можна. Додайте окрему домовленість.',
      );
    if (data.payeeType === 'lawyer') {
      const lawyer = users.find((u) => u.id === data.lawyerId && u.active && u.role === 'lawyer');
      if ((!lawyer || !next.memberIds.includes(lawyer.id)) && !(old && old.lawyerId === data.lawyerId))
        fail('Оберіть юриста з команди справи.');
    }
    if (
      data.advocateId &&
      !users.some(
        (u) =>
          u.id === data.advocateId && u.active && u.role === 'leader' && next.memberIds.includes(u.id),
      ) &&
      old?.advocateId !== data.advocateId
    )
      fail('Оберіть адвоката з команди справи.');
    const a = {
      id: old?.id || id(),
      payeeType: data.payeeType,
      lawyerId: data.payeeType === 'lawyer' ? String(data.lawyerId || '') : '',
      payeeName: data.payeeType === 'external' ? String(data.payeeName || '').trim() : '',
      advocateId: String(data.advocateId || ''),
      mode: data.mode,
      percent: data.mode === 'percent' ? Number(data.percent) : 0,
      amount: data.mode === 'fixed' ? money(data.amount) : 0,
      currency: data.mode === 'percent' ? next.currency : data.currency,
      reason: String(data.reason || '').trim(),
      createdAt: old?.createdAt || now,
      creatorId: old?.creatorId || actorId,
      updatedAt: now,
    };
    if (old) next.feeAllocations[next.feeAllocations.indexOf(old)] = a;
    else next.feeAllocations.push(a);
  } else if (type === 'recordFeeTransfer' || type === 'settleFeeAllocation') {
    const allocation = next.feeAllocations.find((a) => a.id === data.allocationId);
    if (!allocation) fail('Спочатку додайте домовленість про виплату.');
    const quick = type === 'settleFeeAllocation',
      amount = quick
        ? settlementPreview(allocationTotals(next, allocation, paid)).remaining
        : money(data.amount);
    if (quick && amount <= 0)
      fail('Залишку до повного розрахунку немає. Іншу суму можна записати окремо.');
    const date = quick
      ? new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Europe/Kyiv',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(now))
      : data.date;
    next.feeTransfers.push({
      id: id(),
      allocationId: allocation.id,
      amount,
      currency: allocation.currency,
      advocateId: allocation.advocateId,
      date,
      note: quick
        ? 'Повний взаєморозрахунок за оплаченою частиною гонорару'
        : String(data.note || '').trim(),
      creatorId: actorId,
      createdAt: now,
      ...(quick ? { quickSettlement: true } : {}),
    });
  } else if (type === 'voidFeeTransfer') {
    const transfer = next.feeTransfers.find((t) => t.id === data.transferId && !t.voidedAt);
    if (!transfer) fail('Виплату вже скасовано або не знайдено.');
    transfer.voidedAt = now;
    transfer.voidedBy = actorId;
  } else if (type === 'removeFeeAllocation') {
    if (next.feeTransfers.some((t) => t.allocationId === data.allocationId))
      fail('Домовленість має історію виплат. Її можна редагувати, але не видаляти.');
    const old = next.feeAllocations.find((a) => a.id === data.allocationId);
    if (!old) fail('Домовленість уже видалено.');
    next.feeAllocations = next.feeAllocations.filter((a) => a.id !== old.id);
  } else fail('Невідома фінансова дія.');
  return validateMatterFinance(next);
}

export function calculationRows(
  snapshot,
  { today = new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' }) } = {},
) {
  return snapshot.matters
    .filter((m) => m.canFinance)
    .map((m) => {
      const balance = paymentBalance(snapshot.payments, m),
        payments = snapshot.payments.filter((p) => p.matterId === m.id),
        lastPayment =
          payments
            .filter((p) => p.kind === 'payment')
            .map((p) => p.date)
            .sort()
            .at(-1) || '';
      return {
        matter: m,
        ...balance,
        lastPayment,
        overdue: balance.remaining > 0 && !!m.paymentDueDate && m.paymentDueDate < today,
        allocations: (m.feeAllocations || []).map((a) => ({
          allocation: a,
          ...allocationTotals(m, a, balance.paid),
        })),
      };
    });
}
