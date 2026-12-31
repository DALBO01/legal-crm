import {
  pulseMoneyBreakdown,
  pulseCaseMoneySeries,
  cashForecast,
  forecastHistory,
} from '../src/pulse.mjs';
import { feeSettlementControl } from './fee-settlement.mjs';

export function createPulseFinance({
  state,
  esc,
  icon,
  money,
  dateLabel,
  action,
  metric: renderMetric,
  panel,
  monthsChart,
}) {
  const metric = (g, caption) =>
    renderMetric(
      g.title,
      money(g.total, g.currency),
      caption + (g.unvalued ? ' · без визначеної суми ' + g.unvalued : ''),
      'money-summary',
      g.key,
    );
  function source(
    data,
    {
      currency,
      key,
      area = '',
      month = '',
      limit = 100,
      compact = false,
      close = false,
      groups: provided,
    },
  ) {
    const groups = provided || pulseMoneyBreakdown(data, currency),
      g = groups[key] || groups['allocation-debt'];
    const all = [...g.rows, ...g.unknownRows].filter(
        (r) =>
          (!area || (r.matter.area || 'Не зазначено') === area) && (!month || r.date?.startsWith(month)),
      ),
      visible = all.slice(0, compact ? 4 : limit),
      total = all.reduce((n, r) => n + Math.round((r.amount || 0) * 100), 0) / 100;
    const sourceRow = (r) => {
      const m = r.matter;
      let context = '',
        formula = '';
      if (r.kind === 'allocation') {
        context = `Нараховано ${money(r.earned, currency)} · ${data.scope.leader ? 'Виплачено' : 'Отримано'} ${money(r.transferred, currency)}`;
        formula =
          r.allocation.mode === 'percent'
            ? `${r.allocation.percent}% від ${['forecast', 'forecast-debt'].includes(g.key) ? 'погоджених ' + money(r.agreed, currency) : 'отриманих від клієнта ' + money(r.basePaid, currency)}`
            : 'Фіксована домовленість';
      } else if (r.kind === 'client-debt')
        context = `Погоджено ${money(r.agreed, currency)} · Отримано ${money(r.paid, currency)}${r.due ? ' · строк ' + dateLabel(r.due) : ''}`;
      else if (r.kind === 'payment' || r.kind === 'refund')
        context =
          (r.kind === 'refund' ? 'Повернення' : 'Оплата') +
          ' · ' +
          dateLabel(r.date) +
          (r.originalCurrency !== currency
            ? ' · ' + money(r.originalAmount, r.originalCurrency) + ' зараховано за курсом операції'
            : '');
      else if (r.kind === 'transfer')
        context = (data.scope.leader ? 'Виплата' : 'Отримано') + ' · ' + dateLabel(r.date);
      const canWrite =
        m.canFinance && m.canWrite !== false && state().permissions.modules.includes('bills');
      return `<div class="pulse-finance-source"><button class="pulse-finance-case" data-action="pulse-case-finance" data-id="${esc(m.id)}"><span class="pulse-finance-case-name">${esc(m.number)} · ${esc(m.title)}</span>${r.payee ? `<span class="pulse-finance-payee">${esc(r.payee)}</span>` : ''}${context ? `<small>${esc(context)}</small>` : ''}${formula ? `<small>${esc(formula)}</small>` : ''}</button><div class="pulse-source-value"><strong>${money(r.amount, currency)}</strong>${r.allocation && g.key === 'allocation-debt' ? feeSettlementControl({ matter: m, allocation: r.allocation, totals: { forecast: r.forecast, earned: r.earned, transferred: r.transferred, remaining: r.remaining, currency }, esc, icon, money, writable: canWrite }) : ''}</div></div>`;
    };
    return `<section class="panel pulse-drill pulse-finance-details" data-money-source="${g.key}"><div class="pulse-source-heading">${icon('money')}<div><h3>${esc(g.title)}${area ? ' · ' + esc(area) : ''}</h3><p>${g.current ? 'Поточний залишок на ' + dateLabel(data.today) : month ? dateLabel(month + '-01') : data.year + ' рік'} · ${all.length} ${g.key === 'receipts' || g.key === 'outgoing' ? 'операцій' : 'записів'}</p></div><strong>${money(total, currency)}</strong>${close ? action('До огляду', 'close-drill', '', 'link') : ''}</div><div class="pulse-finance-sources">${visible.length ? visible.map(sourceRow).join('') : '<p class="inline-empty">За цим показником записів немає.</p>'}</div>${all.length > visible.length ? action(compact ? 'Показати всі · ' + all.length : 'Показати ще', 'drill', `data-kind="money-summary" data-value="${g.key}" data-area="${esc(area)}" data-limit="${compact ? 100 : limit + 100}"`, 'link') : ''}${g.unvalued ? '<p class="pulse-source-note">Погоджену суму не зазначено в ' + g.unvalued + ' домовленостях. Вони позначені прочерком і не додаються до суми.</p>' : ''}</section>`;
  }
  function view(data, { currency, year, area, confirmed, detail, forecastOpen }) {
    const groups = pulseMoneyBreakdown(data, currency),
      leader = data.scope.leader;
    if (!data.financial.length)
      return '<section class="panel pulse-panel"><p class="inline-empty">Немає доступних фінансових даних за цими умовами.</p></section>';
    const cards = leader
      ? [
          metric(groups.receipts, year + ' рік · фактичні оплати мінус повернення'),
          metric(groups['client-debt'], 'Поточні погоджені суми мінус отримані оплати'),
          metric(groups['allocation-debt'], 'Поточні нарахування мінус фактичні виплати'),
        ]
      : [
          metric(groups.receipts, year + ' рік · фактичні виплати на мою користь'),
          metric(groups['forecast-debt'], 'Від повної погодженої суми, мінус уже отримане'),
          metric(groups['allocation-debt'], 'Від отриманих оплат клієнта, мінус уже отримане'),
        ];
    const primary =
      detail?.kind === 'money-summary'
        ? source(data, {
            groups,
            currency,
            key: detail.value,
            area: detail.area,
            limit: detail.limit,
            close: true,
          })
        : detail?.kind === 'money-month'
          ? source(data, { currency, key: 'cashflow', month: detail.value, close: true })
          : source(data, { currency, key: leader ? 'client-debt' : 'allocation-debt', compact: true });
    const series = pulseCaseMoneySeries(data, currency).slice(0, 5),
      seriesLabels = leader
        ? ['Погоджено', 'Отримано від клієнта', 'До сплати']
        : ['Погоджена частка', 'Нараховано', 'Отримано мною'],
      seriesMax = Math.max(1, ...series.flatMap((r) => r.values.map((v) => v || 0)));
    const caseChart = series.length
      ? panel(
          leader ? 'Оплати за справами' : 'Мої частки за справами',
          'Поточний стан · ' + currency + ' · натисніть справу, щоб відкрити розрахунки',
          `<div class="pulse-contract-chart">${series.map((r) => `<button class="pulse-contract-row" data-action="pulse-case-finance" data-id="${esc(r.matter.id)}" aria-label="${esc(r.matter.number + ' · ' + r.matter.title + ' · ' + r.values.map((v, i) => seriesLabels[i] + ' ' + money(v, currency)).join(', '))}"><span class="pulse-contract-case"><strong>${esc(r.matter.number)}</strong><span>${esc(r.matter.title)}</span></span><span class="pulse-contract-series">${r.values.map((v, i) => `<span class="pulse-series-meter"><span>${seriesLabels[i]}</span><i><b class="pulse-series-${i}" style="width:${(Math.max(0, v || 0) / seriesMax) * 100}%"></b></i><strong>${money(v, currency)}</strong></span>`).join('')}</span></button>`).join('')}</div>`,
          'bill',
          'pulse-contracts',
        )
      : '';
    const incomeAreas = new Map();
    for (const r of groups.receipts.rows) {
      const name = r.matter.area || 'Не зазначено';
      if (!incomeAreas.has(name)) incomeAreas.set(name, { name, total: 0, count: 0 });
      const g = incomeAreas.get(name);
      g.total += Math.round(r.amount * 100);
      g.count++;
    }
    const areas = [...incomeAreas.values()].sort((a, b) => b.total - a.total),
      max = Math.max(1, ...areas.map((a) => Math.abs(a.total)));
    const sector = areas.length
      ? panel(
          'Заробіток за напрямами',
          leader ? 'Отримані оплати клієнтів, мінус повернення' : 'Фактично отримані мною виплати',
          `<div class="pulse-income-areas">${areas.map((a) => `<button data-action="pulse-drill" data-kind="money-summary" data-value="receipts" data-area="${esc(a.name)}"><span>${esc(a.name)}</span><i><b style="width:${(Math.abs(a.total) / max) * 100}%"></b></i><strong>${money(a.total / 100, currency)}</strong></button>`).join('')}</div>`,
          'matters',
          'pulse-income',
        )
      : '';
    const history = leader ? forecastHistory(state(), currency, { area }) : [],
      forecast = leader
        ? cashForecast(
            history.map((m) => m.value),
            { confirmed },
          )
        : null;
    const forecastPanel = leader
      ? `<details class="panel pulse-forecast-section" ${forecastOpen ? 'open' : ''}><summary>${icon('calendar')}Орієнтир наступного місяця <span>За історією оплат</span>${icon('down')}</summary><label class="pulse-confirm"><input type="checkbox" id="pulse-history-confirm" ${confirmed ? 'checked' : ''}> Оплати за останні 8 повних місяців внесені повністю</label>${forecast.ready ? `<div class="pulse-forecast"><strong>${money(forecast.estimate, currency)}</strong><span>${forecast.low === forecast.high ? 'Минула похибка нульова. Невизначеність майбутнього не визначена.' : 'Орієнтовний діапазон ' + money(forecast.low, currency) + ' — ' + money(forecast.high, currency)}</span><p>Середня абсолютна похибка ${money(forecast.mae, currency)} на ${forecast.backtests} перевірках минулих періодів.</p><small>${esc(forecast.model)}. Це орієнтир за внесеними оплатами, а не гарантія надходжень.</small></div>` : `<p class="pulse-model-empty">${esc(forecast.reason)}</p>`}</details>`
      : '';
    const flow = panel(
      'Грошовий рух за місяцями',
      leader ? 'Суми зарахування у валюті справи · ' + currency : 'Фактично отримано мною · ' + currency,
      monthsChart(data, 'money-month'),
      'board',
      'pulse-feature',
    );
    const charts = sector ? `<div class="pulse-grid pulse-finance-grid">${flow}${sector}</div>` : flow;
    return `<div class="pulse-metrics pulse-money-cards">${cards.join('')}</div>
   ${
     leader
       ? `<div class="pulse-cash-strip">${action('Виплачено за ' + year + ' рік · ' + money(groups.outgoing.total, currency) + icon('chevron'), 'drill', 'data-kind="money-summary" data-value="outgoing"', 'link')}
    <span>Надходження мінус виплати ${money(groups.receipts.total - groups.outgoing.total, currency)} · до інших витрат і податків</span></div>`
       : ''
   }
   ${detail ? primary : ''}${charts}${caseChart}${detail ? '' : primary}${forecastPanel}`;
  }
  return { view, source };
}
