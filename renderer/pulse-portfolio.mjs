export function createPulsePortfolio({ esc, icon, action, metric, panel, bars, monthsChart, caseRow }) {
  function practice(data) {
    const total = data.active.length;
    if (!total) return '<p class="inline-empty">Немає активних справ за цими умовами.</p>';
    const palette = [
      'var(--accent)',
      'var(--pulse-teal)',
      'var(--pulse-purple)',
      'var(--pulse-amber)',
      'var(--pulse-rose)',
      '#627997',
    ];
    const color = (i) => palette[i] || `oklch(58% 0.12 ${Math.round(i * 137.5) % 360})`;
    let cursor = 0;
    const segments = data.areas.map((g, i) => {
      const start = cursor;
      cursor += (g.count / total) * 100;
      return `${color(i)} ${start}% ${cursor}%`;
    });
    const legend = data.areas
      .map(
        (
          g,
          i,
        ) => `<button type="button" data-action="pulse-drill" data-kind="area" data-value="${esc(g.label)}">
    <i style="background:${color(i)}"></i><span>${esc(g.label)}</span><strong>${g.count}</strong></button>`,
      )
      .join('');
    return `<div class="pulse-donut-area">
   <div class="pulse-donut" style="--pulse-ring:conic-gradient(${segments.join(',')})"><strong>${total}</strong><span>у роботі зараз</span></div>
   <div class="pulse-donut-legend">${legend}</div>
  </div>`;
  }
  function overview(data) {
    const closedValue = data.closed.length === 0 && data.closedUndated.length ? '—' : data.closed.length;
    const closedCaption = data.closedUndated.length
      ? `${data.year} рік · ще ${data.closedUndated.length} без дати закриття`
      : `${data.year} рік · зафіксовані закриття`;
    const attention = data.noNext.length
      ? `<div class="pulse-attention">${data.noNext
          .slice(0, 4)
          .map((m) => caseRow(m))
          .join('')}</div>
   ${data.noNext.length > 4 ? action('Усі · ' + data.noNext.length + icon('chevron'), 'drill', 'data-kind="no-next"', 'link') : ''}`
      : '<p class="inline-empty">Наступні дії зазначено для всіх активних справ.</p>';
    const movement = panel(
      'Як змінюється портфель',
      data.year + ' рік · кожна справа рахується один раз у періоді',
      monthsChart(data, 'case-month'),
      'board',
      'pulse-feature',
    );
    const areas = panel(
      'Напрями практики',
      'Поточний склад справ · натисніть напрям',
      practice(data),
      'matters',
      'pulse-practice',
    );
    const stages = panel(
      'Поточні стадії',
      'Кількість справ на кожній стадії',
      bars(data.stages, 'stage'),
      'list',
      'pulse-stages',
    );
    const next = panel(
      'Потребує наступної дії',
      'У цих справах у CRM не зазначено наступної події або невиконаного завдання.',
      attention,
      'clock',
      'pulse-next',
    );
    return `<div class="pulse-metrics">
   ${metric('Справи у роботі', data.active.length, 'Зараз · відкриті й призупинені', 'active')}
   ${metric('Додано справ', data.added.length, data.year + ' рік · нові записи у CRM', 'added')}
   ${metric('Закрито справ', closedValue, closedCaption, 'closed')}
  </div>
  <div class="pulse-period-note">${icon('help')}<span>Додані справи можуть бути давніми за фактичним початком роботи.</span>
   ${data.closedUndated.length ? action('Показати закриті без дати', 'drill', 'data-kind="closed-undated"', 'link') : ''}</div>
  <div class="pulse-grid pulse-overview">${movement}${areas}${next}${stages}</div>`;
  }
  function work(data) {
    const actions = data.months.reduce((n, m) => n + m.actions.length, 0),
      done = data.completed.length === 0 && data.completedUndated.length ? '—' : data.completed.length;
    const sectorTable = data.workAreas.length
      ? `<div class="pulse-work-sectors"><div class="pulse-sector-labels"><span>Напрям</span><span>Справ</span><span>Завдань виконано</span><span>Дій внесено</span></div>${data.workAreas.map((g) => `<button data-action="pulse-drill" data-kind="work-area" data-value="${esc(g.label)}"><span>${esc(g.label)}</span><strong>${g.count}</strong><strong>${g.completed}</strong><strong>${g.actions}</strong></button>`).join('')}</div>`
      : '<p class="inline-empty">За вибраний рік ще немає датованих відміток виконаної роботи.</p>';
    const ages = data.stages.map((g) => {
      const days = g.rows
          .map(data.stageAge)
          .filter((n) => n !== null)
          .sort((a, b) => a - b),
        n = days.length,
        value = n ? (n % 2 ? days[(n - 1) / 2] : (days[n / 2 - 1] + days[n / 2]) / 2) : null;
      return { ...g, known: n, days: value };
    });
    const ageMax = Math.max(1, ...ages.map((g) => g.days || 0));
    const aging = !ages.length
      ? '<p class="inline-empty">Немає активних справ за цими умовами.</p>'
      : `<div class="pulse-stage-age">${ages.map((g) => `<button data-action="pulse-drill" data-kind="stage" data-value="${esc(g.label)}"><span>${esc(g.label)}<small>${g.known} із ${g.count} справ мають дату відмітки</small></span><i class="pulse-age-track"><b style="width:${((g.days || 0) / ageMax) * 100}%"></b></i><strong>${g.days === null ? '—' : Math.round(g.days) + ' дн.'}</strong></button>`).join('')}</div>`;
    return `<div class="pulse-metrics">
   ${metric('Виконано завдань', done, data.year + ' рік · за датою виконання', 'completed')}
   ${metric('Справи з рухом', data.moved.length, 'Виконані завдання, дії або зміна стадії', 'moved')}
   ${metric('Зафіксовано дій', actions, data.year + ' рік · за датою виконання', 'actions')}
  </div>
  ${data.completedUndated.length ? `<div class="pulse-period-note">${icon('help')}<span>${action('Виконані завдання без дати · ' + data.completedUndated.length, 'drill', 'data-kind="completed-undated"', 'link')} не враховано в підсумку року.</span></div>` : ''}
  <div class="pulse-grid pulse-results">
   ${panel('Результати за місяцями', 'Окремі види відміток, без оцінювання трудомісткості', monthsChart(data, 'result-month'), 'board', 'pulse-feature')}
   ${panel('У яких напрямах працювали', data.year + ' рік · робота у ваших справах', sectorTable, 'matters', 'pulse-sectors')}
   ${panel('Розклад і строки за місяцями', 'Відоме навантаження · майбутні місяці містять тільки заплановані події', monthsChart(data, 'month'), 'calendar', 'pulse-load')}
   ${panel('Час від відмітки стадії', 'Медіана за датованими справами. Дата відмітки в CRM може відрізнятися від фактичного початку стадії.', aging, 'clock', 'pulse-ages')}
  </div>`;
  }
  return { overview, work };
}
