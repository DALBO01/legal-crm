import {
  DAY_RULES,
  dayAdvocates,
  dayCandidates,
  daySelection,
  hasDayFilter,
  initialDayScope,
  normalizeDayScope,
} from '../src/dashboard-scope.mjs';
import { calendarEventInstant, dateKey, shiftDate } from '../src/kyiv-calendar.mjs';

const glyph =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h18l-7 8v5l-4 2v-7L3 5Z"/></svg>';
const modeName = (value) => DAY_RULES.find(([key]) => key === value)?.[1] || 'За моєї участі';

export function scopeButton(state, button, esc) {
  if (!state.permissions.modules.some((id) => ['matters', 'hearings', 'meetings', 'tasks'].includes(id)))
    return '';
  const scope = state.dashboardLayout?.scope || initialDayScope(state);
  const modified = hasDayFilter(scope);
  const rules = new Map(scope.rules.map((r) => [r.id, r.mode]));
  const hint = dayAdvocates(state).map((u) => u.name + ' · ' + modeName(rules.get(u.id)));
  if (scope.exceptions.length) hint.push('Винятки · ' + scope.exceptions.length);
  const title = ['Фільтр справ', ...hint].join('\n');
  return button(
    glyph + '<span>Фільтр справ</span>',
    'dashboard-scope',
    `aria-label="Фільтр справ" aria-haspopup="dialog" title="${esc(title)}"`,
    'day-scope-trigger' + (modified ? ' filtered' : ''),
  );
}

export function openDayScope(state, { button, icon, esc, showModal, commit, report }) {
  const leaders = dayAdvocates(state),
    now = Date.now(),
    last = shiftDate(dateKey(now), 29);
  let scope = normalizeDayScope(state.dashboardLayout?.scope || initialDayScope(state));
  let tab = 'rules',
    query = '',
    filter = 'all',
    limit = 50,
    pending = false;
  const candidates = dayCandidates(state, now).map((c, index) => ({ ...c, index }));
  const canMatters = state.permissions.modules.includes('matters');
  const canHearings = state.permissions.modules.includes('hearings');
  const upcoming = (canHearings ? state.hearings : []).filter((h) => {
    const start = calendarEventInstant(h.start),
      end = calendarEventInstant(h.end || h.start);
    return Number.isFinite(start) && end > now && dateKey(start) <= last;
  });
  const control = (text, key, extra = '') =>
    `<button type="button" data-scope-command="${key}" class="btn ${extra}">${text}</button>`;
  const body = `<div id="day-scope" data-motion="${state.dashboardLayout?.motion !== false}">
    <div class="scope-preview" aria-live="polite"></div>
    <div class="scope-tabs" role="group" aria-label="Відбір справ">
      ${control('За адвокатами', 'rules')}${control('Окремі справи <b></b>', 'cases')}
    </div>
    <div class="scope-page"></div>
    <label class="scope-personal"><input type="checkbox" data-scope-personal>
      <span><strong>Завжди показувати мої завдання, зустрічі й засідання</strong>
      <small>Навіть якщо я приховаю відповідну справу.</small></span></label>
    <p class="scope-note">Лише для вашого профілю. Календар, нагадування й доступ команди не зміняться.</p>
  </div>`;
  const footer =
    control(icon('restore') + 'Початкові', 'reset', 'link') +
    button('Скасувати', 'close-modal') +
    control(icon('check') + 'Застосувати', 'apply', 'primary');
  showModal('Що показувати у «Моєму дні»', body, footer, 'day-scope-dialog');
  const root = document.getElementById('day-scope'),
    dialog = root.closest('.dialog');
  const find = (selector) => dialog.querySelector(selector),
    page = find('.scope-page');
  const personal = find('[data-scope-personal]');
  const ruleSelect = (index, name, mode) =>
    `<select data-scope-lawyer="${index}" aria-label="${esc(name)}">${DAY_RULES.map(
      ([key, label]) => `<option value="${key}" ${mode === key ? 'selected' : ''}>${label}</option>`,
    ).join('')}</select>`;

  function preview() {
    const selection = daySelection(state, scope),
      parts = [];
    if (canMatters)
      parts.push([
        'Активні справи',
        state.matters.filter((m) => m.status !== 'Закрита' && selection.visible.has(m.id)).length,
      ]);
    if (canHearings) parts.push(['Засідання на 30 днів', upcoming.filter(selection.showHearing).length]);
    if (!parts.length)
      parts.push([
        'Завдання',
        state.tasks.filter(
          (t) => t.assigneeId === state.actor.id && t.status !== 'Виконано' && selection.showTask(t),
        ).length,
      ]);
    find('.scope-preview').innerHTML = parts
      .map(([label, n]) => `<span><b>${n}</b>${label}</span>`)
      .join('');
    const count = find('[data-scope-command=cases] b');
    count.hidden = !scope.exceptions.length;
    count.textContent = String(scope.exceptions.length);
    personal.checked = scope.personal;
    for (const item of findAllTabs())
      item.setAttribute('aria-pressed', String(tab === item.dataset.scopeCommand));
    const hint = find('.scope-customs');
    if (hint)
      hint.hidden =
        scope.other !== 'customs' && !leaders.some((u) => selection.rule(u.id) === 'customs');
    return selection;
  }
  const findAllTabs = () => dialog.querySelectorAll('.scope-tabs button');

  function rules() {
    const values = new Map(scope.rules.map((r) => [r.id, r.mode]));
    const row = (index, name, initials, mode) => `<div class="scope-row">
      <i aria-hidden="true">${initials}</i><strong>${esc(name)}</strong>${ruleSelect(index, name, mode)}</div>`;
    page.innerHTML = `<div class="scope-lawyers">
      ${leaders.map((u, i) => row(i, u.name, esc(u.initials || u.name.slice(0, 1)), values.get(u.id) || 'team')).join('')}
      ${row('other', 'Без адвоката в команді', icon('matters'), scope.other)}
    </div>
    <p class="scope-rule-hint">«За моєї участі» охоплює справи, де ви в команді. «Усі доступні» додає також засідання ДСА без картки справи.</p>
    <p class="scope-rule-hint scope-customs" hidden>Митні справи визначаються за напрямом і назвою. Якщо відомий лише номер, виберіть його в розділі «Окремі справи».</p>`;
    preview();
  }

  function list() {
    const selection = preview(),
      values = new Map(scope.exceptions.map((e) => [e.key, e.show]));
    const matches = candidates.filter(
      (c) =>
        (filter === 'all' ||
          (filter === 'exceptions' && values.has(c.key)) ||
          (filter === 'include' && values.get(c.key) === true) ||
          (filter === 'exclude' && values.get(c.key) === false)) &&
        query
          .trim()
          .toLocaleLowerCase('uk')
          .replace(/№/gu, '')
          .split(/\s+/u)
          .every((word) => c.search.includes(word)),
    );
    const host = find('.scope-list');
    const entries = matches
      .slice(0, limit)
      .map((c) => {
        const index = c.index,
          show = values.get(c.key),
          value = show === undefined ? 'auto' : show ? 'include' : 'exclude';
        const included = c.key.startsWith('case:')
          ? selection.visible.has(c.key.slice(5))
          : selection.showHearing(c.hearing);
        return `<div class="scope-case" data-included="${included}">
        <div><small>${esc(c.number)} <b>${included ? 'Включено' : 'Приховано'}</b></small>
        <strong title="${esc(c.title)}">${esc(c.title)}</strong><small>${esc(c.detail)}</small></div>
        <select data-scope-case="${index}" aria-label="${esc('Показ справи ' + c.number + ' ' + c.title)}">
        ${[
          ['auto', 'За правилом'],
          ['include', 'Показувати'],
          ['exclude', 'Приховати'],
        ]
          .map(
            ([key, label]) =>
              `<option value="${key}" ${value === key ? 'selected' : ''}>${label}</option>`,
          )
          .join('')}</select></div>`;
      })
      .join('');
    host.innerHTML =
      entries ||
      `<div class="scope-empty">${filter !== 'all' && !query ? 'Таких винятків немає' : 'Справ за цим запитом немає'}</div>`;
    if (matches.length > limit)
      host.insertAdjacentHTML(
        'beforeend',
        control('Ще справи · ' + (matches.length - limit), 'more', 'link'),
      );
    find('.scope-result-count').textContent = `Знайдено · ${matches.length}`;
  }
  function cases() {
    page.innerHTML = `<div class="scope-find">
      <label>${icon('search')}<input type="search" data-scope-find placeholder="Назва або номер справи" aria-label="Знайти справу" value="${esc(query)}"></label>
      <select data-scope-filter aria-label="Показати справи">${[
        ['all', 'Усі справи'],
        ['exceptions', 'Винятки'],
        ['include', 'Додані'],
        ['exclude', 'Приховані'],
      ]
        .map(([v, text]) => `<option value="${v}" ${filter === v ? 'selected' : ''}>${text}</option>`)
        .join('')}</select>
    </div><div class="scope-list" role="group" aria-label="Правила для окремих справ"></div>
    <div class="scope-rule-hint"><span class="scope-result-count"></span> · Вибір для справи має перевагу над правилом адвоката.</div>`;
    list();
    find('[data-scope-find]').focus({ preventScroll: true });
  }
  dialog.addEventListener('input', (event) => {
    if (event.target.matches('[data-scope-find]')) {
      query = event.target.value;
      limit = 50;
      list();
      find('.scope-list').scrollTop = 0;
    }
  });
  dialog.addEventListener('change', (event) => {
    const el = event.target;
    if (pending) return;
    if (el === personal) {
      scope.personal = el.checked;
      if (tab === 'cases') list();
      else preview();
    }
    if (el.hasAttribute('data-scope-lawyer')) {
      const index = el.dataset.scopeLawyer;
      if (index === 'other') scope.other = el.value;
      else {
        const id = leaders[Number(index)].id;
        scope.rules = scope.rules.filter((r) => r.id !== id);
        if (el.value !== 'team') scope.rules.push({ id, mode: el.value });
      }
      preview();
    }
    if (el.hasAttribute('data-scope-filter')) {
      filter = el.value;
      limit = 50;
      list();
      find('.scope-list').scrollTop = 0;
    }
    if (el.hasAttribute('data-scope-case')) {
      const index = Number(el.dataset.scopeCase),
        key = candidates[index].key;
      scope.exceptions = scope.exceptions.filter((e) => e.key !== key);
      if (el.value !== 'auto') scope.exceptions.push({ key, show: el.value === 'include' });
      const top = find('.scope-list').scrollTop;
      list();
      find('.scope-list').scrollTop = top;
      (find(`[data-scope-case="${index}"]`) || find('[data-scope-filter]')).focus({
        preventScroll: true,
      });
    }
  });
  dialog.addEventListener('click', async (event) => {
    const trigger = event.target.closest('[data-scope-command]');
    if (!trigger || pending) return;
    const action = trigger.dataset.scopeCommand;
    if (action === 'rules') {
      tab = action;
      rules();
    }
    if (action === 'cases') {
      tab = action;
      cases();
    }
    if (action === 'more') {
      const top = find('.scope-list').scrollTop;
      limit += 50;
      list();
      find('.scope-list').scrollTop = top;
    }
    if (action === 'reset') {
      scope = initialDayScope(state);
      tab = 'rules';
      query = '';
      filter = 'all';
      limit = 50;
      rules();
    }
    if (action === 'apply') {
      pending = true;
      trigger.disabled = true;
      try {
        await commit(normalizeDayScope(scope), root);
      } catch (err) {
        if (root.isConnected) report(err);
      } finally {
        pending = false;
        trigger.disabled = false;
      }
    }
  });
  rules();
  find('[data-scope-command=rules]').focus({ preventScroll: true });
}
