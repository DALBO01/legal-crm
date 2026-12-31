import { pulseData, pulseScope } from '../src/pulse.mjs';
import { normalizeDashboardLayout } from '../src/dashboard-layout.mjs';
import { createPulseFinance } from './pulse-finance.mjs';
import { createPulsePortfolio } from './pulse-portfolio.mjs';

const calendarYear = () =>
  Number(
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric' }).format(new Date()),
  );
const monthName = (key) =>
  new Date(key + '-15T12:00:00').toLocaleDateString('uk-UA', { month: 'short' });
const sections = [
  ['overview', 'Огляд', 'board'],
  ['work', 'Результати й робота', 'tasks'],
  ['money', 'Гроші', 'money'],
];
const symbols = {
  active: 'matters',
  added: 'plus',
  closed: 'check',
  completed: 'tasks',
  moved: 'matters',
  actions: 'list',
  receipts: 'money',
  'client-debt': 'bill',
  'forecast-debt': 'bill',
  'allocation-debt': 'clock',
};

export function createPulseUI({
  state,
  esc,
  icon,
  button,
  money,
  dateLabel,
  head,
  go,
  openCaseFinance,
}) {
  let section = 'overview',
    year = calendarYear(),
    currency = 'UAH',
    area = '',
    detail = null,
    confirmed = false,
    forecastOpen = false;
  const action = (label, name, attrs = '', style = '') => button(label, 'pulse-' + name, attrs, style);
  function panel(title, subtitle, body, symbol = 'board', extra = '') {
    return `<section class="panel pulse-panel ${extra}">
   <div class="pulse-panel-heading">${icon(symbol)}<div><h3>${esc(title)}</h3>${subtitle ? `<p>${esc(subtitle)}</p>` : ''}</div></div>
   ${body}</section>`;
  }
  function metric(label, value, caption, kind, key = '') {
    const financial = kind === 'money-summary';
    const display = financial ? esc(value).replace(/\s(?=\D+$)/u, ' ') : esc(value);
    return `<button type="button" class="pulse-metric" data-action="pulse-drill" data-kind="${kind}" ${financial ? `data-value="${esc(key)}"` : ''}>
    <i>${icon(symbols[key || kind])}</i><span class="pulse-metric-label">${esc(label)}</span>
    <strong ${financial ? `style="--amount-length:${String(value).length}"` : ''}>${display}</strong><small>${esc(caption)}</small>
    ${financial ? `<span class="pulse-metric-link">Деталі ${icon('chevron')}</span>` : ''}
   </button>`;
  }
  const recordRow = (
    action,
    id,
    number,
    title,
    caption,
  ) => `<button type="button" class="pulse-record" data-action="${action}" data-id="${esc(id)}">
  ${number ? `<span class="pulse-number">${esc(number)}</span>` : icon('document')}
  <span class="pulse-record-copy"><strong>${esc(title)}</strong><small>${esc(caption)}</small></span>${icon('chevron')}</button>`;
  const caseRow = (m, context = '') =>
    recordRow(
      'open-matter',
      m.id,
      m.number,
      m.title,
      [m.stage || 'Стадію не вказано', context].filter(Boolean).join(' · '),
    );
  function bars(groups, kind) {
    const max = Math.max(1, ...groups.map((g) => g.count));
    if (!groups.length) return '<p class="inline-empty">Немає активних справ за цими умовами.</p>';
    return `<div class="pulse-bars">${groups
      .slice(0, 8)
      .map(
        (
          g,
        ) => `<button type="button" class="pulse-bar" data-action="pulse-drill" data-kind="${kind}" data-value="${esc(g.label)}">
   <span class="pulse-bar-label">${esc(g.label)}</span><span class="pulse-bar-track"><i style="--bar-size:${(g.count / max) * 100}%"></i></span><strong>${g.count}</strong></button>`,
      )
      .join('')}
   ${groups.length > 8 ? action('Усі категорії', 'drill', `data-kind="${kind}"`, 'link') : ''}</div>`;
  }

  // All four charts use the same controls. Amounts stay in minor units until formatting.
  function monthsChart(data, kind) {
    const leader = data.scope.leader,
      financial = kind === 'money-month';
    const { title, labels, keys } = {
      'case-month': {
        title: 'Додані та закриті справи за місяцями',
        labels: ['Додано до CRM', 'Зафіксовано закриття'],
        keys: ['added', 'closed'],
      },
      'result-month': {
        title: 'Виконана робота за місяцями',
        labels: ['Виконані завдання', 'Дії', 'Зміни стадії'],
        keys: ['completed', 'actions', 'stageChanges'],
      },
      month: {
        title: 'Зареєстроване навантаження за місяцями',
        labels: ['Засідання', 'Зустрічі', 'Строки завдань'],
        keys: ['hearings', 'meetings', 'tasks'],
      },
      'money-month': {
        title: 'Суми за місяцями',
        labels: leader ? ['Отримано від клієнтів', 'Виплачено'] : ['Отримано мною'],
        keys: leader ? ['clientMoney', 'transfers'] : ['myTransfers'],
      },
    }[kind];
    const rows = data.months.map((m) => ({
      key: m.key,
      values: keys.map((k) => (financial ? m[k][currency] || 0 : m[k].length)),
    }));
    const max = Math.max(
      1,
      ...rows.map(({ values }) =>
        kind === 'month' ? values.reduce((a, b) => a + b, 0) : Math.max(...values.map(Math.abs)),
      ),
    );
    const current = data.today.slice(0, 7),
      flat = rows.every((r) => r.values.every((v) => v === 0));
    const legend = labels
      .map((label, i) => `<span><i class="pulse-series-${i}"></i>${label}</span>`)
      .join('');
    const buttons = rows
      .map(({ key, values }) => {
        const description =
          monthName(key) +
          ' · ' +
          labels
            .map((l, i) => l + ' ' + (financial ? money(values[i] / 100, currency) : values[i]))
            .join(', ');
        const plot = values
          .map(
            (v, i) =>
              `<i class="pulse-series-${i}${v < 0 ? ' negative' : ''}" style="--bar-height:${(Math.abs(v) / max) * 100}%"></i>`,
          )
          .join('');
        const amount = values[0] / 100;
        const value = financial
          ? Math.abs(amount) >= 1000
            ? (amount / 1000).toLocaleString('uk-UA', { maximumFractionDigits: 1 }) + ' тис.'
            : amount.toLocaleString('uk-UA', { maximumFractionDigits: 0 })
          : kind === 'month'
            ? values.reduce((a, b) => a + b, 0)
            : values.join(' / ');
        return `<button type="button" class="pulse-month ${key > current ? 'is-future' : ''}" data-action="pulse-drill" data-kind="${kind}" data-value="${key}"
     ${key === current ? 'aria-current="date"' : ''} aria-label="${esc(description)}" title="${esc(description)}">
     <span class="pulse-month-value">${esc(value)}</span><span class="pulse-month-plot">${plot}</span><span class="pulse-month-label">${monthName(key)}</span>
    </button>`;
      })
      .join('');
    return `<div class="pulse-months ${flat ? 'is-flat' : ''} ${kind === 'case-month' ? 'pulse-case-flow' : ''}" role="group" aria-label="${title}">${buttons}</div>
    <div class="pulse-legend">${legend}</div>`;
  }
  const portfolioUI = createPulsePortfolio({
    esc,
    icon,
    action,
    metric,
    panel,
    bars,
    monthsChart,
    caseRow,
  });
  const financeUI = createPulseFinance({
    state,
    esc,
    icon,
    money,
    dateLabel,
    action,
    metric,
    panel,
    monthsChart,
  });
  function drilldown(data) {
    if (!detail) return '';
    let rows = [],
      title = 'Деталі показника';
    const record = (r, table) => ({
      title: r.title || r.description || (table === 'hearings' ? 'Засідання' : 'Запис'),
      date: r.due || r.start || r.date,
      matterId: r.matterId,
      table,
      id: r.id,
    });
    if (detail.kind === 'added') {
      rows = data.added.map((m) => ({ matter: m, context: 'Додано ' + dateLabel(m.createdAt) }));
      title = 'Додано справ до CRM · ' + year;
    }
    if (detail.kind === 'closed') {
      rows = data.closed.map((m) => ({
        matter: m,
        context: 'Закриття зафіксовано ' + dateLabel(m.closedAt),
      }));
      title = 'Закриті справи · ' + year;
    }
    if (detail.kind === 'closed-undated') {
      rows = data.closedUndated.map((m) => ({ matter: m, context: 'Дата закриття невідома' }));
      title = 'Закриті справи без дати';
    }
    if (detail.kind === 'completed') {
      rows = data.completed.map((r) => ({ ...record(r, 'tasks'), date: r.completedAt }));
      title = 'Виконано завдань · ' + year;
    }
    if (detail.kind === 'completed-undated') {
      rows = data.completedUndated.map((r) => ({ ...record(r, 'tasks'), date: null }));
      title = 'Виконані завдання без дати';
    }
    if (detail.kind === 'moved') {
      rows = data.moved.map((m) => ({ matter: m }));
      title = 'Справи з рухом · ' + year;
    }
    if (detail.kind === 'work-area') {
      rows = (data.workAreas.find((g) => g.label === detail.value)?.rows || []).map((m) => ({
        matter: m,
      }));
      title = 'Робота · ' + detail.value + ' · ' + year;
    }
    if (detail.kind === 'case-month') {
      const month = data.months.find((m) => m.key === detail.value);
      rows = [
        ...(month?.added || []).map((m) => ({ matter: m, context: 'Додано ' + dateLabel(m.createdAt) })),
        ...(month?.closed || []).map((m) => ({
          matter: m,
          context: 'Закриття ' + dateLabel(m.closedAt),
        })),
      ];
      title = 'Рух справ · ' + monthName(detail.value) + ' ' + year;
    }
    if (detail.kind === 'result-month') {
      const m = data.months.find((m) => m.key === detail.value);
      rows = [
        ...(m?.completed || []).map((r) => ({ ...record(r, 'tasks'), date: r.completedAt })),
        ...(m?.actions || []).map((r) => ({ title: r.title, matterId: r.matterId, date: r.occurredOn })),
        ...(m?.stageChanges || []).map((r) => ({
          title: 'Зміна стадії · ' + r.title,
          matterId: r.matterId,
          date: r.recordedAt,
        })),
      ];
      title = 'Відмітки роботи · ' + monthName(detail.value) + ' ' + year;
    }
    if (detail.kind === 'active') {
      rows = data.active.map((m) => ({ matter: m }));
      title = 'Активні справи';
    }
    if (detail.kind === 'no-next') {
      rows = data.noNext.map((m) => ({ matter: m }));
      title = 'Без зазначеної наступної дії';
    }
    if (['area', 'stage'].includes(detail.kind)) {
      const groups = data[detail.kind === 'area' ? 'areas' : 'stages'];
      rows = groups
        .filter((g) => !detail.value || g.label === detail.value)
        .flatMap((g) => g.rows.map((m) => ({ matter: m })));
      title = detail.value || 'Справи за категоріями';
    }
    if (detail.kind === 'overdue') {
      rows = data.overdue.map((r) => record(r, 'tasks'));
      title = 'Прострочені завдання';
    }
    if (detail.kind === 'week') {
      rows = [
        ...data.weekHearings.map((r) => record(r, 'hearings')),
        ...data.weekMeetings.map((r) => record(r, 'meetings')),
        ...data.weekTasks.map((r) => record(r, 'tasks')),
      ];
      title = 'Найближчі 7 днів';
    }
    if (['hearings', 'tasks', 'actions', 'month'].includes(detail.kind)) {
      const months = data.months.filter((m) => detail.kind !== 'month' || m.key === detail.value);
      for (const m of months)
        for (const table of ['hearings', 'meetings', 'tasks', 'actions'])
          if (detail.kind === 'month' || detail.kind === table)
            for (const r of m[table])
              rows.push(
                table === 'actions'
                  ? { title: r.title, date: r.occurredOn, matterId: r.matterId }
                  : record(r, table),
              );
      title =
        detail.kind === 'month'
          ? 'Записи за ' + monthName(detail.value) + ' ' + year
          : 'Записи за ' + year + ' рік';
    }
    const records = rows
      .map((r) => {
        if (r.matter) return caseRow(r.matter, r.context);
        const number = r.matterId ? data.scope.matters.find((m) => m.id === r.matterId)?.number : '';
        return recordRow(
          r.matterId ? 'open-matter' : 'pulse-open-task',
          r.matterId || r.id || '',
          number,
          r.title,
          r.date ? dateLabel(r.date) : 'Дату не зазначено',
        );
      })
      .join('');
    return `<section class="panel pulse-drill"><div class="pulse-source-heading">${icon('list')}<h3>${esc(title)} · ${rows.length}</h3>
   ${action(icon('close'), 'close-drill', 'aria-label="Закрити деталі"', 'icon-btn')}</div>
   <div class="pulse-source-rows">${records || '<p class="inline-empty">Внесених записів немає.</p>'}</div></section>`;
  }
  function filters(years, areas) {
    const select = (id, label, symbol, options) =>
      `<label class="pulse-filter">${icon(symbol)}<select id="pulse-${id}" aria-label="${label}">${options}</select>${icon('down')}</label>`;
    return (
      select(
        'area',
        'Напрям практики',
        'filter',
        '<option value="">Усі напрями</option>' +
          areas
            .map(
              (name) =>
                `<option value="${esc(name)}" ${area === name ? 'selected' : ''}>${esc(name)}</option>`,
            )
            .join(''),
      ) +
      select(
        'year',
        'Рік аналітики',
        'calendar',
        [...years]
          .sort((a, b) => b - a)
          .map((y) => `<option ${y === year ? 'selected' : ''}>${y}</option>`)
          .join(''),
      ) +
      (section === 'money'
        ? select(
            'currency',
            'Валюта аналітики',
            'money',
            ['UAH', 'USD', 'EUR']
              .map((c) => `<option ${c === currency ? 'selected' : ''}>${c}</option>`)
              .join(''),
          )
        : '')
    );
  }
  function view() {
    const data = pulseData(state(), { year, area }),
      years = new Set([year, calendarYear(), calendarYear() + 1]);
    for (const row of [
      ...data.scope.payments,
      ...data.scope.hearings,
      ...data.scope.tasks,
      ...data.scope.matters,
      ...data.scope.matters.flatMap((m) => [...(m.roadmap || []), ...(m.statusHistory || [])]),
    ]) {
      const value =
        row.date || row.start || row.due || row.occurredOn || row.recordedAt || row.createdAt;
      if (value && /^\d{4}/.test(value)) years.add(Number(value.slice(0, 4)));
    }
    const allAreas = [
      ...new Set(
        pulseScope(state())
          .matters.map((m) => m.area)
          .filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b, 'uk'));
    const { skin, followTheme, motion } = normalizeDashboardLayout(
      state().dashboardLayout,
      state().personalLinks,
    );
    const title = head(
      'Пульс',
      data.scope.leader
        ? 'Ваша команда · справи за вашою участю'
        : 'Ваша робота · справи за вашою участю',
      filters(years, allAreas),
      'pulse-head',
    );
    const tabs = sections
      .map(([id, label, symbol]) =>
        action(
          icon(symbol) + label,
          'section',
          `data-section="${id}" aria-pressed="${section === id}"`,
          section === id ? 'active' : '',
        ),
      )
      .join('');
    const content =
      section === 'money'
        ? financeUI.view(data, { currency, year, area, confirmed, detail, forecastOpen })
        : detail
          ? drilldown(data)
          : section === 'overview'
            ? portfolioUI.overview(data)
            : portfolioUI.work(data);
    return `${title}<div class="tabs pulse-tabs" role="group" aria-label="Розділи Пульсу">${tabs}</div>
   <div class="pulse-workspace pulse-surface" data-section="${section}" data-skin="${skin}" data-follow-theme="${followTheme}" data-motion="${motion}">
    ${content}
    <details class="pulse-methods"><summary>${icon('help')}Як рахуються показники${icon('down')}</summary><div><p>Усі показники обчислюються з доступних записів. Справи іншого адвоката, у яких ви не є учасником, до огляду не входять.</p><p>Додані справи рахуються за датою внесення до CRM, а не фактичним початком юридичної роботи. Закриття — за збереженою відміткою зміни стану, раз на справу за період. Закриття не означає виграш. Дати, яких немає, не підміняються останньою зміною. Поточний портфель не залежить від вибраного року. Рік застосовується до розкладу, строків, дій і грошових операцій. Сума різних валют не змішується. Частковий поточний рік не порівнюється з повним минулим.</p><p>Немає запису — немає підтвердження. Збережений графік не доводить участь у засіданні. Автоматично розраховані години рахунка не є фактичними трудовитратами.</p><p>Прогноз порівнює медіану трьох місяців зі стійким трендом Theil–Sen. Переможець визначається за меншою середньою абсолютною похибкою при послідовній перевірці на минулих місяцях без використання майбутніх даних. Сезонність і невнесені операції можуть погіршити результат.</p></div></details></div>`;
  }
  function refreshTop(refresh) {
    refresh();
    document.querySelector('#workspace')?.scrollTo({ top: 0, behavior: 'instant' });
  }
  function wire(refresh) {
    document.querySelector('.pulse-forecast-section')?.addEventListener('toggle', (e) => {
      forecastOpen = e.target.open;
    });
    document.querySelector('#pulse-area')?.addEventListener('change', (e) => {
      area = e.target.value;
      detail = null;
      confirmed = false;
      refreshTop(refresh);
    });
    document.querySelector('#pulse-year')?.addEventListener('change', (e) => {
      year = Number(e.target.value);
      detail = null;
      refreshTop(refresh);
    });
    document.querySelector('#pulse-currency')?.addEventListener('change', (e) => {
      currency = e.target.value;
      confirmed = false;
      detail = null;
      refreshTop(refresh);
    });
    document.querySelector('#pulse-history-confirm')?.addEventListener('change', (e) => {
      confirmed = e.target.checked;
      refresh();
    });
  }
  async function handle(name, data, refresh) {
    if (!name.startsWith('pulse-')) return false;
    const action = name.slice(6);
    if (action === 'section') {
      section = data.section;
      detail = null;
      refreshTop(refresh);
    }
    if (action === 'drill') {
      const previous =
        data.limit && detail
          ? detail.origin
          : {
              kind: data.kind,
              value: data.value,
              area: data.area,
              top: document.querySelector('#workspace')?.scrollTop || 0,
            };
      detail = {
        kind: data.kind,
        value: data.value,
        area: data.area,
        limit: Number(data.limit) || 100,
        origin: previous,
      };
      refresh();
      const drill = document.querySelector('.pulse-drill');
      const animate =
        drill?.closest('[data-motion=true]') &&
        matchMedia('(prefers-reduced-motion:no-preference)').matches;
      drill?.querySelector('[data-action=pulse-close-drill]')?.focus({ preventScroll: true });
      const host = drill?.closest('#workspace'),
        header = host?.querySelector('.workspace-heading');
      if (host && header) {
        // Filters and tab labels may occupy more than one line in narrow windows.
        const inset = getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
        const top =
          host.scrollTop + drill.getBoundingClientRect().top - host.getBoundingClientRect().top - inset;
        host.scrollTo({ top: Math.max(0, top), behavior: animate ? 'smooth' : 'instant' });
      }
    }
    if (action === 'close-drill') {
      const origin = detail?.origin;
      detail = null;
      refresh();
      const host = document.querySelector('#workspace');
      const source =
        origin &&
        host &&
        [...host.querySelectorAll('[data-action=pulse-drill]')].find(
          (el) =>
            el.dataset.kind === origin.kind &&
            el.dataset.value === origin.value &&
            el.dataset.area === origin.area,
        );
      host?.scrollTo({ top: origin?.top || 0, behavior: 'instant' });
      source?.focus({ preventScroll: true });
    }
    if (action === 'case-finance') {
      if (openCaseFinance) await openCaseFinance(data.id);
      else await go('matters', data.id);
    }
    if (action === 'open-task') await go('tasks');
    return true;
  }
  return {
    view,
    wire,
    handle,
    reset() {
      section = 'overview';
      year = calendarYear();
      currency = 'UAH';
      area = '';
      detail = null;
      confirmed = false;
      forecastOpen = false;
    },
  };
}
