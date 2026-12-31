import { normalizeDashboardLayout } from '../src/dashboard-layout.mjs';
import { taskIsOverdue } from '../src/task-deadline.mjs';
import { dateKey, shiftDate } from '../src/kyiv-calendar.mjs';

export function workAppearance(state) {
  const { skin, followTheme, motion } = normalizeDashboardLayout(
    state.dashboardLayout,
    state.personalLinks,
  );
  return `data-skin="${skin}" data-follow-theme="${followTheme}" data-motion="${motion}"`;
}
export const workFilters = ['today', 'overdue', 'week', 'high'];
export function inTaskFilter(t, filter, today = dateKey(), now = Date.now()) {
  if (!filter) return true;
  if (t.status === 'Виконано') return false;
  if (filter === 'today') return t.due === today;
  if (filter === 'overdue') return taskIsOverdue(t, { today, now });
  if (filter === 'week') return t.due > today && t.due <= shiftDate(today, 7);
  if (filter === 'high') return ['Високий', 'Терміновий'].includes(t.priority);
  return false;
}

const formatDay = new Intl.DateTimeFormat('uk-UA', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const formatShort = new Intl.DateTimeFormat('uk-UA', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});
function label(day) {
  const date = new Date(day + 'T12:00:00Z');
  return Number.isFinite(+date) ? formatShort.format(date) : '';
}
const seven = (today) => label(shiftDate(today, 1)) + ' – ' + label(shiftDate(today, 7));

export function taskWorkspace(ctx) {
  const {
    state,
    tab,
    esc,
    icon,
    ib,
    button,
    rows,
    scopeRows,
    scopeSwitch,
    query,
    filter,
    today,
    pageRows,
    footer,
    matter,
    userName,
    dateLabel,
    priorityBadge,
    sortable,
    completedTools,
    selection,
  } = ctx;
  const now = Date.now();
  const done = scopeRows.filter((x) => x.status === 'Виконано').length;
  const remaining = scopeRows.length - done;
  const todayAll = scopeRows.filter((x) => x.due === today).length;
  const filters = [
    ['today', 'Сьогодні', 'calendar', 'Зі строком сьогодні'],
    ['overdue', 'Прострочені', 'clock', 'Строк уже минув'],
    ['week', 'Наступні 7 днів', 'calendar', seven(today)],
    ['high', 'У пріоритеті', 'star', 'Високий і терміновий'],
  ];
  function metric([key, title, symbol, hint]) {
    const count = scopeRows.filter((x) => inTaskFilter(x, key, today, now)).length;
    const ratio = todayAll ? (todayAll - count) / todayAll : 0;
    const round = `<svg class="work-progress" viewBox="0 0 76 76" aria-hidden="true">
   <circle cx="38" cy="38" r="32"/><circle cx="38" cy="38" r="32" pathLength="100" stroke-dasharray="${Math.round(100 * ratio)} 100"/>
   </svg>`;
    const main = key === 'today';
    const subtitle = main
      ? todayAll
        ? `Виконано ${todayAll - count} із ${todayAll}`
        : 'Немає завдань на день'
      : hint;
    return `<button type="button" data-action="task-window" data-value="${key}" aria-pressed="${key === filter}"
    class="work-metric ${main ? 'work-water' : ''}" aria-label="${title}. До виконання ${count}. ${subtitle}" title="${key === filter ? 'Скасувати фільтр' : hint}">
    ${main ? '<i class="work-wave"></i>' : ''}
    <span class="work-meter">${main ? round : icon(symbol)}<b>${count}</b></span>
    <span class="work-description"><strong>${title}</strong><small>${subtitle}</small></span>
   </button>`;
  }
  const tabs = [
    ['open', 'До виконання', remaining],
    ['done', 'Виконані', done],
    ['all', 'Усі', scopeRows.length],
  ];
  const listTabs = tabs
    .map(
      ([key, text, n]) =>
        `<button type="button" data-action="tab" class="${tab === key ? 'active' : ''}" data-value="${key}" aria-pressed="${tab === key}">${text}<small>${n}</small></button>`,
    )
    .join('');
  const isDone = tab === 'done';
  function row(t) {
    const closed = t.status === 'Виконано',
      late = taskIsOverdue(t, { today, now }),
      same = t.due === today;
    const m = matter(t.matterId),
      who = state.users.find((x) => x.id === t.assigneeId);
    const status = closed ? 'done' : t.status === 'У роботі' ? 'active' : 'planned';
    const check = `<input class="task-check" type="checkbox" data-task="${esc(t.id)}" aria-label="Виконано. ${esc(t.title)}" ${closed ? 'checked' : ''} ${!t.canEdit ? 'disabled' : ''}>`;
    const link = m
      ? `<button class="work-case" data-action="open-matter" data-id="${esc(m.id)}" title="${esc(m.title)}">${icon('matters')}<span>№ ${esc(m.number)} · ${esc(m.title)}</span></button>`
      : `<small class="work-private">${icon('lock')}Особисте</small>`;
    const when = same
      ? 'Сьогодні'
      : t.due === shiftDate(today, 1)
        ? 'Завтра'
        : t.due === shiftDate(today, -1)
          ? 'Учора'
          : t.due
            ? dateLabel(t.due)
            : 'Без строку';
    const remove =
      closed && t.canDelete
        ? ib('trash', 'remove-completed-task', `data-id="${esc(t.id)}"`, 'Видалити виконане завдання')
        : '';
    const edit = t.canEdit
      ? ib('edit', 'edit', `data-table="tasks" data-id="${esc(t.id)}"`, 'Редагувати завдання')
      : '';
    return `<tr data-status="${status}" class="${late ? 'is-late' : same && !closed ? 'is-today' : ''}">
   ${isDone ? `<td class="task-select-cell"><input type="checkbox" data-completed-task="${esc(t.id)}" aria-label="Вибрати для видалення. ${esc(t.title)}" ${selection.has(t.id) ? 'checked' : ''} ${t.canDelete ? '' : 'disabled'}></td>` : ''}
   <td class="work-title-cell"><div class="work-tick">${check}<div><strong>${esc(t.title)}</strong>${link}</div></div></td>
   <td class="work-person"><span><i aria-hidden="true">${esc(who?.initials?.slice(0, 2) || '·')}</i>${esc(userName(t.assigneeId))}</span></td>
   <td class="work-deadline"><span title="${esc(t.due || '')}">${when}${t.dueTime ? ' · ' + esc(t.dueTime) : ''}</span>${late ? '<small>Прострочено</small>' : ''}</td>
   <td class="work-priority">${priorityBadge(t)}</td>
   <td class="work-status"><span>${esc(t.status)}</span></td>
   <td class="work-edit"><div>${edit}${remove}</div></td></tr>`;
  }
  function table() {
    return `<table class="work-table ${isDone ? 'work-done-list' : ''}" aria-label="Завдання">
   <thead><tr>${isDone ? '<th class="task-select-cell"><input type="checkbox" id="select-completed-page" aria-label="Вибрати виконані завдання на сторінці"></th>' : ''}
    <th>Завдання та справа</th><th>Виконавець</th><th>${sortable('Строк', 'due')}</th><th>Пріоритет</th><th>Стан</th><th aria-label="Дії"></th></tr></thead>
   <tbody>${pageRows(rows).map(row).join('')}</tbody>
   </table>${footer(rows.length)}`;
  }
  const emptyLabel = query
    ? 'Збігів не знайдено'
    : filter
      ? 'За цим фільтром завдань немає'
      : isDone
        ? 'Виконаних завдань поки немає'
        : done && tab === 'open'
          ? 'Усі завдання виконано'
          : 'Завдань поки немає';
  const empty = `<div class="work-empty"><span>${icon(done && !query && !filter && !isDone ? 'check' : 'tasks')}</span><h3>${emptyLabel}</h3>
   <p>${query ? 'Спробуйте іншу назву, номер справи або ім’я.' : filter ? 'Зніміть фільтр, щоб повернутися до списку.' : isDone ? 'Тут з’являться завдання, які ви позначите виконаними.' : 'Додайте завдання або виберіть шаблон для справи.'}</p></div>`;
  const chip = filter
    ? button(
        esc(filters.find((x) => x[0] === filter)[1]) + icon('close'),
        'task-window',
        `data-value="${filter}" aria-label="Зняти фільтр строку або пріоритету"`,
        'work-clear',
      )
    : '';
  const date = formatDay.format(new Date(today + 'T12:00:00Z'));
  return `<section class="work-surface work-tasks" ${workAppearance(state)}>
  <header class="work-head"><div><h1>Завдання</h1><p>${date[0].toLocaleUpperCase('uk') + date.slice(1)}</p></div>
   ${scopeSwitch}
   <div class="work-add">${button(icon('plus') + 'Нове завдання', 'new-task', '', 'primary')}</div>
  </header>
  <div class="work-stats" role="group" aria-label="До виконання за обраним виконавцем">${filters.map(metric).join('')}</div>
  <section class="work-list" aria-label="Список завдань">
   <div class="work-tools">
    <div class="work-tabs" role="group" aria-label="Стан завдань">${listTabs}</div>
    <div class="work-search">${icon('search')}<input id="list-search" value="${esc(query)}" aria-label="Знайти завдання" placeholder="Знайти завдання…">${query ? ib('close', 'clear-task-search', '', 'Очистити пошук завдань') : ''}</div>
    ${button(icon('list') + 'Шаблон', 'apply-template', 'title="Застосувати шаблон до справи" aria-label="Застосувати шаблон"', 'work-template')}
   </div>
   ${chip ? `<div class="work-chips">${chip}<span role="status">Знайдено завдань · ${rows.length}</span></div>` : ''}
   ${isDone && rows.length ? completedTools(rows) : ''}
   ${rows.length ? table() : empty}
  </section></section>`;
}
