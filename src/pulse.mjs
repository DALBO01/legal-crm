import { calculationRows, paymentCredit, cents } from './calculations.mjs';
import { roadmapEntries } from './matter-roadmap.mjs';
const day = (value) => {
  if (value == null || value === '') return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
};
const median = (values) => {
  const rows = [...values].sort((a, b) => a - b),
    n = rows.length;
  return n ? (n % 2 ? rows[(n - 1) / 2] : (rows[n / 2 - 1] + rows[n / 2]) / 2) : null;
};
const round = (x) => Math.round(x * 100) / 100;
const monthKey = (year, index) => `${year}-${String(index + 1).padStart(2, '0')}`;
export function pulseScope(snapshot, { area = '' } = {}) {
  const id = snapshot.actor.id,
    leader = snapshot.actor.role === 'leader' || snapshot.actor.adminMode === true;
  const matters = snapshot.matters.filter((m) => m.memberIds.includes(id) && (!area || m.area === area)),
    ids = new Set(matters.map((m) => m.id)),
    members = new Map(matters.map((m) => [m.id, new Set(m.memberIds)]));
  return {
    ...snapshot,
    matters,
    tasks: snapshot.tasks.filter(
      (t) =>
        (!area || ids.has(t.matterId)) &&
        (t.assigneeId === id ||
          (leader && ids.has(t.matterId) && members.get(t.matterId).has(t.assigneeId))),
    ),
    hearings: snapshot.hearings.filter(
      (e) => !e.restricted && ids.has(e.matterId) && (!leader || e.advocateId === id),
    ),
    meetings: snapshot.meetings.filter(
      (e) =>
        !e.restricted &&
        (!area || ids.has(e.matterId)) &&
        (ids.has(e.matterId) || e.creatorId === id || e.participantIds?.includes(id)),
    ),
    payments: snapshot.payments.filter((p) => ids.has(p.matterId)),
    bills: snapshot.bills.filter((b) => ids.has(b.matterId)),
    timeEntries: snapshot.timeEntries.filter(
      (t) => ids.has(t.matterId) && (!leader ? t.userId === id : true),
    ),
    leader,
  };
}
export function pulseData(
  snapshot,
  { year = Number(day(Date.now()).slice(0, 4)), area = '', now = new Date() } = {},
) {
  const s = pulseScope(snapshot, { area }),
    today = day(now),
    nowMs = new Date(now).getTime(),
    yearKey = String(year),
    active = s.matters.filter((m) => m.status !== 'Закрита');
  const months = Array.from({ length: 12 }, (_, i) => ({
    key: monthKey(year, i),
    hearings: [],
    meetings: [],
    tasks: [],
    actions: [],
    stageChanges: [],
    added: [],
    closed: [],
    completed: [],
    clientMoney: {},
    transfers: {},
    myTransfers: {},
  }));
  const bucket = (date) => months.find((m) => m.key === String(date).slice(0, 7));
  for (const h of s.hearings) {
    const b = bucket(day(h.start));
    if (b) b.hearings.push(h);
  }
  for (const m of s.meetings) {
    const b = bucket(day(m.start));
    if (b) b.meetings.push(m);
  }
  for (const t of s.tasks) {
    const b = bucket(t.due);
    if (b) b.tasks.push(t);
  }
  const added = s.matters.filter(
      (m) => day(m.createdAt).startsWith(yearKey + '-') && day(m.createdAt) <= today,
    ),
    closed = [],
    closedUndated = s.matters.filter(
      (m) =>
        m.status === 'Закрита' &&
        !(m.statusHistory || []).some((e) => e.to === 'Закрита' && e.from !== null && e.recordedAt),
    );
  for (const m of added) bucket(day(m.createdAt))?.added.push(m);
  for (const m of s.matters) {
    const event = (m.statusHistory || [])
      .filter(
        (e) =>
          e.to === 'Закрита' &&
          e.from !== null &&
          day(e.recordedAt).startsWith(yearKey + '-') &&
          day(e.recordedAt) <= today,
      )
      .sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))[0];
    if (event) {
      const row = { ...m, closedAt: event.recordedAt };
      closed.push(row);
      bucket(day(event.recordedAt))?.closed.push(row);
    }
  }
  const completed = s.tasks.filter(
      (t) =>
        t.status === 'Виконано' &&
        t.completedAt &&
        day(t.completedAt).startsWith(yearKey + '-') &&
        day(t.completedAt) <= today,
    ),
    completedUndated = s.tasks.filter((t) => t.status === 'Виконано' && !t.completedAt);
  for (const t of completed) bucket(day(t.completedAt))?.completed.push(t);
  for (const m of s.matters) {
    const entries = roadmapEntries(m),
      initialStage = entries.find((e) => e.type === 'stage')?.id;
    for (const e of entries.filter((e) => !e.voidedAt)) {
      if (
        (e.type === 'stage' && (e.baseline || e.id === initialStage)) ||
        (!s.leader && e.actorId !== s.actor.id)
      )
        continue;
      const date = e.type === 'action' ? e.occurredOn : day(e.recordedAt);
      if (!date || date > today) continue;
      const b = bucket(date);
      if (b) (e.type === 'action' ? b.actions : b.stageChanges).push({ ...e, matterId: m.id });
    }
  }
  const ledger = {
    ...s,
    payments: s.payments.filter((p) => p.date <= today),
    matters: s.matters.map((m) => ({
      ...m,
      feeTransfers: (m.feeTransfers || []).filter((t) => t.date <= today),
    })),
  };
  const financial = calculationRows(ledger, { today }),
    fm = new Map(financial.map((r) => [r.matter.id, r]));
  for (const p of s.payments) {
    const r = fm.get(p.matterId),
      b = bucket(p.date);
    if (!r || !b || p.date > today) continue;
    const c = r.matter.currency;
    b.clientMoney[c] =
      (b.clientMoney[c] || 0) + (p.kind === 'refund' ? -1 : 1) * cents(paymentCredit(p, r.matter));
  }
  for (const r of financial)
    for (const t of r.matter.feeTransfers || []) {
      if (t.voidedAt || t.date > today) continue;
      const b = bucket(t.date);
      if (!b) continue;
      b.transfers[t.currency] = (b.transfers[t.currency] || 0) + cents(t.amount);
      const a = r.matter.feeAllocations.find((a) => a.id === t.allocationId);
      if (a?.payeeType === 'lawyer' && a.lawyerId === s.actor.id)
        b.myTransfers[t.currency] = (b.myTransfers[t.currency] || 0) + cents(t.amount);
    }
  const group = (items, key) => {
    const groups = new Map();
    for (const m of items) {
      const label = key(m) || 'Не зазначено';
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(m);
    }
    return [...groups]
      .map(([label, rows]) => ({ label, count: rows.length, rows }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'uk'));
  };
  const overdue = s.tasks.filter((t) => t.status !== 'Виконано' && t.due < today),
    nextDay = new Date(nowMs);
  nextDay.setDate(nextDay.getDate() + 7);
  const nextKey = day(nextDay);
  const weekHearings = s.hearings.filter(
      (e) => day(e.start) >= today && day(e.start) <= nextKey && new Date(e.end || e.start) > now,
    ),
    weekMeetings = s.meetings.filter(
      (e) => day(e.start) >= today && day(e.start) <= nextKey && new Date(e.end || e.start) > now,
    ),
    weekTasks = s.tasks.filter((t) => t.status !== 'Виконано' && t.due >= today && t.due <= nextKey);
  const noNext = active.filter(
    (m) =>
      !s.tasks.some((t) => t.matterId === m.id && t.status !== 'Виконано') &&
      !s.hearings.some((e) => e.matterId === m.id && new Date(e.end || e.start) > now) &&
      !s.meetings.some((e) => e.matterId === m.id && new Date(e.end || e.start) > now),
  );
  const stageAge = (m) => {
    const entry = roadmapEntries(m)
      .filter((e) => e.type === 'stage' && !e.voidedAt)
      .at(-1);
    return entry?.recordedAt
      ? Math.max(0, Math.floor((nowMs - Date.parse(entry.recordedAt)) / 86400000))
      : null;
  };
  const movedIds = new Set(
      [
        ...completed.map((t) => t.matterId),
        ...months.flatMap((b) => [...b.actions, ...b.stageChanges].map((e) => e.matterId)),
      ].filter(Boolean),
    ),
    moved = s.matters.filter((m) => movedIds.has(m.id));
  const workAreas = group(moved, (m) => m.area).map((g) => ({
    ...g,
    actions: months.flatMap((b) => b.actions).filter((e) => g.rows.some((m) => m.id === e.matterId))
      .length,
    completed: completed.filter((t) => g.rows.some((m) => m.id === t.matterId)).length,
  }));
  return {
    scope: s,
    year,
    months,
    today,
    active,
    added,
    closed,
    closedUndated,
    completed,
    completedUndated,
    moved,
    workAreas,
    stages: group(active, (m) => m.stage),
    areas: group(active, (m) => m.area),
    states: group(s.matters, (m) => m.status),
    overdue,
    weekHearings,
    weekMeetings,
    weekTasks,
    noNext,
    financial,
    stageAge,
    coverage: {
      stageDateKnown: active.filter((m) => stageAge(m) !== null).length,
      stageDateTotal: active.length,
      unagreed: financial.filter((r) => r.matter.agreed == null).length,
      completedUndated: s.tasks.filter((t) => t.status === 'Виконано' && !t.completedAt).length,
    },
    myAllocations: financial.flatMap((r) =>
      r.allocations
        .filter((a) => a.allocation.lawyerId === s.actor.id)
        .map((a) => ({ ...a, matter: r.matter })),
    ),
    totals: (currency) => {
      const receipts = months.reduce(
          (n, m) => n + (s.leader ? m.clientMoney[currency] || 0 : m.myTransfers[currency] || 0),
          0,
        ),
        out = months.reduce((n, m) => n + (s.leader ? m.transfers[currency] || 0 : 0), 0);
      return { receipts: receipts / 100, out: out / 100, difference: (receipts - out) / 100 };
    },
  };
}
// Every financial headline and its source list share this exact calculation.
export function pulseMoneyBreakdown(data, currency) {
  const s = data.scope,
    groups = {},
    financialById = new Map(data.financial.map((r) => [r.matter.id, r.matter]));
  const make = (key, title, current = false) =>
    (groups[key] = { key, title, current, currency, rows: [], unknownRows: [], total: 0, unvalued: 0 });
  make('receipts', s.leader ? 'Отримано від клієнтів' : 'Фактично отримано мною');
  make('outgoing', s.leader ? 'Виплачено юристам та іншим' : 'Фактично отримано мною');
  make('cashflow', s.leader ? 'Надходження мінус виплати' : 'Отримано мною');
  make('agreed', 'Погоджені гонорари', true);
  make('client-debt', 'Не оплачено клієнтами', true);
  make('forecast', 'Повні погоджені частки', true);
  make('forecast-debt', s.leader ? 'Погоджені частки до виплати' : 'Погоджено, ще не отримано', true);
  make('earned', 'Нараховано за домовленостями', true);
  make('allocation-debt', s.leader ? 'Нараховано, ще не виплачено' : 'Нараховано, ще не отримано', true);
  const payee = (a) =>
    a.payeeType === 'external' ? a.payeeName : s.users.find((u) => u.id === a.lawyerId)?.name || 'Юрист';
  const add = (key, row) => {
    if (row.amount == null) {
      groups[key].unvalued++;
      groups[key].unknownRows.push(row);
      return;
    }
    groups[key].rows.push(row);
  };
  for (const r of data.financial) {
    const m = r.matter;
    if (s.leader && m.currency === currency) {
      if (m.agreed != null) add('agreed', { matter: m, amount: m.agreed, kind: 'agreement' });
      if (r.remaining > 0)
        add('client-debt', {
          matter: m,
          amount: r.remaining,
          paid: r.paid,
          agreed: m.agreed,
          due: m.paymentDueDate,
          kind: 'client-debt',
        });
    }
    for (const a of r.allocations) {
      if (a.currency !== currency || (!s.leader && a.allocation.lawyerId !== s.actor.id)) continue;
      const row = {
        matter: m,
        allocation: a.allocation,
        payee: payee(a.allocation),
        basePaid: r.paid,
        agreed: m.agreed,
        forecast: a.forecast,
        earned: a.earned,
        transferred: a.transferred,
        remaining: a.remaining,
        kind: 'allocation',
      };
      add('forecast', { ...row, amount: a.forecast });
      if (a.forecast === null || a.forecast > a.transferred)
        add('forecast-debt', {
          ...row,
          amount: a.forecast === null ? null : Math.round((a.forecast - a.transferred) * 100) / 100,
        });
      add('earned', { ...row, amount: a.earned });
      if (a.remaining > 0) add('allocation-debt', { ...row, amount: a.remaining });
    }
    for (const t of m.feeTransfers || []) {
      const a = m.feeAllocations?.find((a) => a.id === t.allocationId);
      if (
        t.voidedAt ||
        !a ||
        t.currency !== currency ||
        t.date > data.today ||
        !t.date.startsWith(String(data.year) + '-') ||
        (!s.leader && a.lawyerId !== s.actor.id)
      )
        continue;
      const row = {
        matter: m,
        amount: t.amount,
        date: t.date,
        payee: payee(a),
        kind: 'transfer',
        id: t.id,
      };
      add('outgoing', row);
      if (!s.leader) add('receipts', row);
    }
  }
  if (s.leader)
    for (const p of s.payments) {
      const m = financialById.get(p.matterId);
      if (
        !m ||
        m.currency !== currency ||
        p.date > data.today ||
        !p.date.startsWith(String(data.year) + '-')
      )
        continue;
      add('receipts', {
        matter: m,
        amount: (p.kind === 'refund' ? -1 : 1) * paymentCredit(p, m),
        originalAmount: p.amount,
        originalCurrency: p.currency,
        date: p.date,
        kind: p.kind,
        id: p.id,
      });
    }
  groups.cashflow.rows = [
    ...groups.receipts.rows,
    ...(s.leader ? groups.outgoing.rows.map((r) => ({ ...r, amount: -r.amount })) : []),
  ];
  for (const group of Object.values(groups)) {
    group.total = group.rows.reduce((sum, r) => sum + cents(r.amount), 0) / 100;
    group.rows.sort(
      (a, b) =>
        (b.date || '').localeCompare(a.date || '') ||
        b.amount - a.amount ||
        a.matter.number.localeCompare(b.matter.number),
    );
  }
  return groups;
}
export function pulseCaseMoneySeries(data, currency) {
  const rows = [];
  for (const r of data.financial) {
    if (data.scope.leader) {
      if (r.matter.currency === currency)
        rows.push({
          matter: r.matter,
          values: [
            r.matter.agreed ?? null,
            r.paid,
            r.remaining === null ? null : Math.max(0, r.remaining),
          ],
        });
    } else {
      const own = r.allocations.filter(
        (a) => a.currency === currency && a.allocation.lawyerId === data.scope.actor.id,
      );
      if (own.length)
        rows.push({
          matter: r.matter,
          values: [
            own.some((a) => a.forecast === null)
              ? null
              : own.reduce((n, a) => n + cents(a.forecast), 0) / 100,
            own.reduce((n, a) => n + cents(a.earned), 0) / 100,
            own.reduce((n, a) => n + cents(a.transferred), 0) / 100,
          ],
        });
    }
  }
  return rows.sort(
    (a, b) =>
      (data.scope.leader
        ? b.values[2] - a.values[2]
        : (b.values[0] || 0) - b.values[2] - ((a.values[0] || 0) - a.values[2])) ||
      a.matter.number.localeCompare(b.matter.number),
  );
}
const robustLinear = (values) => {
  const slopes = [];
  for (let i = 0; i < values.length; i++)
    for (let j = i + 1; j < values.length; j++) slopes.push((values[j] - values[i]) / (j - i));
  const slope = median(slopes) || 0,
    intercept = median(values.map((v, i) => v - slope * i)) || 0;
  return Math.max(0, intercept + slope * values.length);
};
const recentMedian = (values) => median(values.slice(-3)) || 0;
export function cashForecast(values, { confirmed = false } = {}) {
  if (!confirmed) return { ready: false, reason: 'Підтвердіть повноту оплат за показаний період.' };
  if (
    values.length < 8 ||
    values.some((v) => !Number.isFinite(v)) ||
    values.filter((v) => v !== 0).length < 4
  )
    return { ready: false, reason: 'Потрібно щонайменше 8 повних місяців, з них 4 з оплатами.' };
  const candidates = [
    ['Медіана трьох місяців', recentMedian],
    ['Стійкий тренд Theil–Sen', robustLinear],
  ]
    .map(([name, predict]) => {
      const errors = [];
      let actual = 0;
      for (let i = 4; i < values.length; i++) {
        errors.push(Math.abs(values[i] - predict(values.slice(0, i))));
        actual += Math.abs(values[i]);
      }
      return {
        name,
        predict,
        errors,
        mae: errors.reduce((a, b) => a + b, 0) / errors.length,
        wape: actual ? errors.reduce((a, b) => a + b, 0) / actual : null,
      };
    })
    .sort((a, b) => a.mae - b.mae);
  const best = candidates[0],
    estimate = best.predict(values),
    deviation = Math.max(...best.errors);
  return {
    ready: true,
    model: best.name,
    estimate: round(estimate),
    low: round(Math.max(0, estimate - deviation)),
    high: round(estimate + deviation),
    mae: round(best.mae),
    wape: best.wape,
    backtests: best.errors.length,
    samples: values.length,
  };
}
export function forecastHistory(snapshot, currency, { now = new Date(), area = '' } = {}) {
  const s = pulseScope(snapshot, { area }),
    today = day(now),
    monthStart = new Date(today.slice(0, 7) + '-01T12:00:00Z'),
    rows = [];
  for (let offset = 8; offset >= 1; offset--) {
    const d = new Date(monthStart);
    d.setUTCMonth(d.getUTCMonth() - offset);
    rows.push({ key: d.toISOString().slice(0, 7), value: 0, count: 0 });
  }
  const matters = new Map(s.matters.filter((m) => m.canFinance).map((m) => [m.id, m]));
  for (const p of s.payments) {
    const m = matters.get(p.matterId),
      b = rows.find((b) => b.key === p.date?.slice(0, 7));
    if (m?.currency === currency && b) {
      b.value += (p.kind === 'refund' ? -1 : 1) * cents(paymentCredit(p, m));
      b.count++;
    }
  }
  return rows.map((r) => ({ ...r, value: r.value / 100 }));
}
