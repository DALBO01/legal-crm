import { snapshot } from './core.mjs';
import { roadmapEntries } from './matter-roadmap.mjs';

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => htmlEntities[c]);
const kyivDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kyiv',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const day = (value) =>
  !value ? '' : /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : kyivDay.format(new Date(value));
const date = (value) => (value ? new Date(day(value) + 'T12:00:00').toLocaleDateString('uk-UA') : '—');
const amount = (value, currency) =>
  value == null ? '—' : Number(value).toLocaleString('uk-UA', { style: 'currency', currency });
const validDay = (value) =>
  !value ||
  (/^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(new Date(value).getTime()) &&
    new Date(value).toISOString().slice(0, 10) === value);

export const REPORT_SECTIONS = [
  ['includeCourtDetails', 'Суд і реквізити провадження', true],
  ['includeHearings', 'Засідання', true],
  ['includeRoadmap', 'Хід справи й виконані дії', true],
  ['includeTasks', 'Внутрішні завдання та строки', true],
  ['includeMeetings', 'Зустрічі й учасники', true],
  ['includeWork', 'Облік роботи й години', true],
  ['includeTeam', 'Команда справи', true],
  ['includeContracts', 'Реквізити договорів', true],
  ['includeDocuments', 'Перелік документів', false],
  ['includeFinance', 'Розрахунки доступних мені справ', false],
  ['includeNotes', 'Робочий опис справи', false],
];

export function reportData(state, actorId, options = {}, context = {}) {
  const view = snapshot(state, actorId, context);
  if (view.actor.role === 'reception') throw new Error('Рецепція не має доступу до звітів по справах.');
  const { scope, id, from = '', to = '' } = options;
  if (!validDay(from) || !validDay(to) || (from && to && from > to))
    throw new Error('Перевірте період звіту.');
  if (!['matter', 'client'].includes(scope)) throw new Error('Оберіть звіт по справі або клієнту.');
  const client = scope === 'client' ? view.clients.find((c) => c.id === id) : null;
  const matters = view.matters.filter((m) =>
    scope === 'matter' ? m.id === id : m.clientIds.includes(id),
  );
  if (!matters.length || (scope === 'client' && !client))
    throw new Error('Немає доступних справ для цього звіту.');

  const sections = Object.fromEntries(
    REPORT_SECTIONS.map(([key, , defaultMatter]) => [
      key,
      options[key] === true || (options[key] === undefined && scope === 'matter' && defaultMatter),
    ]),
  );
  const inPeriod = (value) => {
    const d = day(value);
    return (!from || d >= from) && (!to || d <= to);
  };
  const name = (userId) => view.users.find((u) => u.id === userId)?.name || '—';
  const rows = matters.map((m) => ({
    id: m.id,
    number: m.number,
    title: m.title,
    status: m.status,
    stage: m.stage,
    ...(sections.includeCourtDetails
      ? {
          court: m.court || '',
          courtNumber: m.courtNumber || '',
          criminalProceedingNumber: m.criminalProceedingNumber || '',
          criminalProceedingDate: m.criminalProceedingDate || '',
          judge: m.judge || '',
        }
      : {}),
    clients: client
      ? [client.name]
      : m.clientIds.map((clientId) => view.clients.find((c) => c.id === clientId)?.name || '—'),
    team: sections.includeTeam ? m.memberIds.map(name) : null,
    contract:
      sections.includeContracts &&
      m.canFinance &&
      (!client || m.resolvedContract.mode !== 'client' || m.resolvedContract.clientId === client.id)
        ? {
            mode: m.resolvedContract.mode,
            number: m.resolvedContract.number,
            date: m.resolvedContract.date,
          }
        : null,
    description: sections.includeNotes ? m.description || '' : '',
    roadmap: sections.includeRoadmap
      ? roadmapEntries(m)
          .filter((e) => !e.voidedAt)
          .map((e, index) => ({
            type: e.type,
            title: e.title,
            day: day(e.type === 'action' ? e.occurredOn : e.recordedAt) || null,
            index,
          }))
          .filter((e) => (e.day ? inPeriod(e.day) : !from && !to))
          .sort((a, b) => (a.day || '').localeCompare(b.day || '') || a.index - b.index)
          .map(({ index, ...e }) => e)
      : null,
    tasks: sections.includeTasks
      ? view.tasks
          .filter((t) => t.matterId === m.id && inPeriod(t.due))
          .map((t) => ({
            title: t.title,
            due: t.due,
            dueTime: t.dueTime || '',
            status: t.status,
            assignee: name(t.assigneeId),
          }))
      : [],
    hearings: sections.includeHearings
      ? view.hearings
          .filter((h) => h.matterId === m.id && inPeriod(h.start))
          .map((h) => ({ start: h.start, court: h.court, advocate: name(h.advocateId) }))
      : [],
    meetings: sections.includeMeetings
      ? view.meetings
          .filter((e) => e.matterId === m.id && inPeriod(e.start))
          .map((e) => ({ start: e.start, title: e.title, room: e.room, participants: e.participants }))
      : [],
    work: sections.includeWork
      ? view.timeEntries
          .filter((t) => t.matterId === m.id && inPeriod(t.date))
          .map((t) => ({ date: t.date, description: t.description, hours: t.hours }))
      : [],
    documents: sections.includeDocuments
      ? view.documents
          .filter((d) => d.matterId === m.id && inPeriod(d.date))
          .map((d) => ({ name: d.name, category: d.category, date: d.date }))
      : [],
    finance:
      sections.includeFinance && m.canFinance
        ? {
            currency: m.currency,
            agreed: m.agreed,
            balance: m.balance,
            payments: view.payments
              .filter((p) => p.matterId === m.id && inPeriod(p.date))
              .map((p) => ({
                date: p.date,
                kind: p.kind,
                amount: p.amount,
                currency: p.currency,
                caseAmount: p.caseAmount ?? p.amount,
                caseCurrency: m.currency,
                description: p.description,
              })),
            bills: view.bills
              .filter((b) => b.matterId === m.id && inPeriod(b.date))
              .map((b) => ({
                number: b.number,
                date: b.date,
                kind: b.kind,
                total: b.total,
                status: b.status,
              })),
          }
        : null,
  }));
  return {
    scope,
    id,
    from,
    to,
    sections,
    title: scope === 'client' ? 'Зведений звіт для клієнта' : 'Звіт по справі',
    subject: client ? client.name : matters[0].title,
    firmName: view.settings.firmName,
    demo: view.demo,
    createdAt: new Date().toISOString(),
    author: view.actor.name,
    frameworkContract:
      sections.includeContracts && client?.canContract
        ? { number: client.frameworkContract || '', date: client.frameworkContractDate || '' }
        : null,
    matters: rows,
  };
}

const table = (head, rows) =>
  rows.length
    ? `<table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead>
  <tbody>${rows.map((row) => `<tr>${row.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
    : '<p class="muted">Записів за вибраний період немає.</p>';
const section = (heading, head, rows) => `<h3>${heading}</h3>${table(head, rows)}`;

function financeHTML(finance) {
  if (!finance) return '';
  const money = (value) => amount(value, finance.currency);
  return `<h3>Розрахунки · ${esc(finance.currency)}</h3>
  <dl><dt>Погоджено</dt><dd>${money(finance.agreed)}</dd>
  <dt>Чисті оплати за весь час</dt><dd>${money(finance.balance.paid)}</dd>
  <dt>Залишок на сьогодні</dt><dd>${money(finance.balance.remaining)} · ${esc(finance.balance.status)}</dd></dl>
  ${section(
    'Оплати за вибраний період',
    ['Дата', 'Тип', 'Підстава', 'Сума'],
    finance.payments.map((p) => [
      date(p.date),
      p.kind === 'refund' ? 'Повернення' : 'Оплата',
      p.description,
      amount(p.amount, p.currency || finance.currency),
    ]),
  )}
  ${section(
    'Рахунки й акти за вибраний період',
    ['Дата', 'Документ', 'Стан', 'Сума'],
    finance.bills.map((b) => [
      date(b.date),
      (b.kind === 'act' ? 'Акт ' : 'Рахунок ') + (b.number || 'чернетка'),
      b.status,
      money(b.total),
    ]),
  )}`;
}

function matterHTML(m, sections) {
  const proceeding = m.criminalProceedingNumber
    ? `<dt>Номер КП</dt><dd>${esc(m.criminalProceedingNumber)}</dd>
    <dt>Дата реєстрації КП</dt><dd>${date(m.criminalProceedingDate)}</dd>`
    : '';
  const contract =
    m.contract && m.contract.mode !== 'none'
      ? `<dt>Договір</dt>
    <dd>${m.contract.mode === 'client' ? 'Рамковий' : 'По справі'} · ${esc(m.contract.number || 'без номера')} · підписано ${date(m.contract.date)}</dd>`
      : '';
  return `<section><h2>${esc(m.number)} · ${esc(m.title)}</h2>
    <dl><dt>Клієнт</dt><dd>${esc(m.clients.join(', '))}</dd><dt>Стан / стадія</dt><dd>${esc(m.status)} · ${esc(m.stage)}</dd>
    ${
      sections.includeCourtDetails
        ? `<dt>Суд</dt><dd>${esc(m.court || '—')}</dd>${proceeding}
      <dt>Номер судової справи</dt><dd>${esc(m.courtNumber || '—')}</dd><dt>Суддя</dt><dd>${esc(m.judge || '—')}</dd>`
        : ''
    }
    ${m.team ? `<dt>Команда</dt><dd>${esc(m.team.join(', '))}</dd>` : ''}${contract}</dl>
    ${
      m.roadmap
        ? section(
            'Хід справи — етапи та виконані дії',
            ['Дата дії / відмітки', 'Тип', 'Етап або виконана дія'],
            m.roadmap.map((e) => [
              e.day ? date(e.day) : 'Дату не зафіксовано',
              e.type === 'stage' ? 'Відмітка етапу' : 'Виконана дія',
              e.title,
            ]),
          )
        : ''
    }
    ${m.description ? `<h3>Робочий опис</h3><p class="note">${esc(m.description)}</p>` : ''}
    ${
      sections.includeWork
        ? section(
            'Виконані роботи',
            ['Дата', 'Послуга', 'Години'],
            m.work.map((w) => [date(w.date), w.description, w.hours]),
          )
        : ''
    }
    ${
      sections.includeHearings
        ? section(
            'Засідання',
            ['Дата і час', 'Суд', 'Адвокат'],
            m.hearings.map((h) => [
              new Date(h.start).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' }),
              h.court,
              h.advocate,
            ]),
          )
        : ''
    }
    ${
      sections.includeMeetings
        ? section(
            'Зустрічі по справі',
            ['Дата', 'Зустріч', 'Учасники'],
            m.meetings.map((e) => [date(e.start), e.title, e.participants]),
          )
        : ''
    }
    ${
      sections.includeTasks
        ? section(
            'Завдання',
            ['Строк', 'Завдання', 'Стан', 'Виконавець'],
            m.tasks.map((t) => [
              date(t.due) + (t.dueTime ? ' · ' + t.dueTime : ''),
              t.title,
              t.status,
              t.assignee,
            ]),
          )
        : ''
    }
    ${
      sections.includeDocuments
        ? section(
            'Документи',
            ['Дата', 'Назва', 'Тип'],
            m.documents.map((d) => [date(d.date), d.name, d.category]),
          )
        : ''
    }
    ${financeHTML(m.finance)}
  </section>`;
}

export function reportHTML(report) {
  const period = Object.values(report.sections).some(Boolean);
  const snapshotLabel = report.sections.includeFinance ? 'Стан справ і розрахунків' : 'Стан справ';
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${esc(report.title)}</title>
  <style>body{font:12px Arial,sans-serif;color:#20344a;margin:32px;line-height:1.5}header{border-bottom:3px solid #102d48;padding-bottom:16px;margin-bottom:24px}h1{font-size:25px;margin:10px 0}h2{font-size:19px;margin:0 0 10px}h3{font-size:13px;margin:20px 0 7px}section{margin:28px 0;break-before:auto}section+section{border-top:1px solid #ccd6df;padding-top:25px}dl{display:grid;grid-template-columns:150px 1fr;gap:7px;margin:16px 0}dt{color:#64778b}dd{margin:0}table{border-collapse:collapse;width:100%;font-size:11px}th,td{border:1px solid #d9e0e7;padding:8px;text-align:left;vertical-align:top}th{background:#eff4f8}tr{break-inside:avoid}.muted{color:#728194}.note{white-space:pre-wrap}.footer{border-top:1px solid #d9e0e7;padding-top:12px;font-size:10px}h2,h3{break-after:avoid}header .firm{font-weight:bold;color:#102d48}@media print{body{margin:0}}</style>
  </head><body><header><div class="firm">${esc(report.firmName)}</div><h1>${esc(report.title)}</h1><strong>${esc(report.subject)} </strong>
  <p>${period ? `Період активності · ${report.from ? date(report.from) : 'від початку'} — ${report.to ? date(report.to) : 'без кінцевої дати'}<br>` : ''}
  ${snapshotLabel} на ${date(report.createdAt)}</p>
  ${
    report.frameworkContract && (report.frameworkContract.number || report.frameworkContract.date)
      ? `<p>Рамковий договір · ${esc(report.frameworkContract.number || 'без номера')} · підписано ${date(report.frameworkContract.date)}</p>`
      : ''
  }
  ${report.demo ? '<p class="muted">Демонстраційні дані. Усі приклади вигадані.</p>' : ''}</header>
  ${report.matters.map((m) => matterHTML(m, report.sections)).join('')}
  <p class="footer">Сформував ${esc(report.author)}.</p></body></html>`;
}
