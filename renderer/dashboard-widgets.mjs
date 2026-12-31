import {
  dashboardAgenda,
  agendaForMode,
  nextEvent,
  plannerWeek,
  taskProgress,
  agendaClashes,
  availableIntervals,
  mattersWithoutPlan,
} from '../src/dashboard-agenda.mjs';
import { clock, dateKey, shiftDate, ZONE } from '../src/kyiv-calendar.mjs';
import { compareTasks, taskIsOverdue } from '../src/task-deadline.mjs';
import { prioritizeDashboardMatters } from '../src/dashboard-matters.mjs';
import { favoritesFirst } from '../src/matter-favorites.mjs';
import { currentNotifications } from '../src/notifications.mjs';
import { daySelection, hasDayFilter } from '../src/dashboard-scope.mjs';

const short = new Intl.DateTimeFormat('uk-UA', { timeZone: ZONE, day: 'numeric', month: 'short' });
const full = new Intl.DateTimeFormat('uk-UA', {
  timeZone: ZONE,
  day: 'numeric',
  month: 'long',
  weekday: 'long',
});
const weekday = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const noon = (day) => new Date(day + 'T12:00Z');
const plural = (n, forms) =>
  forms[n % 100 >= 11 && n % 100 <= 14 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2];
const duration = (mins) =>
  [mins >= 60 ? Math.floor(mins / 60) + ' год' : '', mins % 60 ? (mins % 60) + ' хв' : '']
    .filter(Boolean)
    .join(' ');
const prettyDay = (value, today) => {
  if (!value) return 'Без строку';
  const day = value.length === 10 ? value : dateKey(value);
  if (day === today) return 'Сьогодні';
  if (day === shiftDate(today, 1)) return 'Завтра';
  if (day === shiftDate(today, -1)) return 'Вчора';
  return short.format(noon(day)) + (day.slice(0, 4) !== today.slice(0, 4) ? ' ' + day.slice(0, 4) : '');
};

// The refracted glass artwork is bundled with the application.
export function dashboardCards(
  state,
  ui,
  { button, icon, esc, userName, courtLabel, taskPriorityBadge },
  now = Date.now(),
) {
  const selection = daySelection(state),
    filtered = hasDayFilter(selection.scope);
  const agenda = dashboardAgenda(state, now, selection),
    { day, mine, meetings, hearings } = agenda;
  const permits = (key) => state.permissions.modules.includes(key);
  const matterMap = new Map(state.matters.map((m) => [m.id, m]));
  const matter = (row) => !row.restricted && matterMap.get(row.matterId);
  const overdue = (t) => taskIsOverdue(t, { today: day, now });
  const todayHearings = hearings.filter((e) => e.day === day);
  const openHearings = hearings.filter((e) => e.endMs > now);
  const office = meetings.filter((e) => e.day === day);
  const tasks = mine
    .filter((t) => t.status !== 'Виконано')
    .sort((a, b) => compareTasks(a, b, { today: day, now }));
  const scoped = { ...state, hearings, meetings, tasks: state.tasks.filter(selection.showTask) };
  const prioritized = permits('matters')
    ? favoritesFirst(
        prioritizeDashboardMatters(scoped, { now, visible: selection.visible }),
        state.favoriteMatterIds,
        (row) => row.matter.id,
      )
    : [];
  const nav = (label, route) =>
    button(
      esc(label) + icon('chevron'),
      'nav',
      `data-route="${route}" aria-label="${esc(label)}" title="${esc(label)}"`,
      'link day-nav',
    );
  const goTasks = button(
    'Усі завдання' + icon('chevron'),
    'dashboard-tasks-all',
    'title="Усі завдання" aria-label="Усі завдання"',
    'link day-nav',
  );
  const goMatters = button(
    'Усі справи' + icon('chevron'),
    'dashboard-matters-all',
    'title="Усі справи" aria-label="Усі справи"',
    'link day-nav',
  );
  const actions = (label, action, attrs = '') =>
    button(icon('plus') + esc(label), action, attrs, 'link day-inline-add');
  const empty = (glyph, text, action = '') =>
    `<div class="day-blank">${icon(glyph)}<span>${esc(text)}</span>${action}</div>`;
  const eventAttr = (e) =>
    `data-table="${e.type === 'hearing' ? 'hearings' : 'meetings'}" data-id="${esc(e.id)}"`;
  const titleOf = (e) =>
    e.type === 'hearing'
      ? matter(e)?.title ||
        (!e.restricted && e.courtNumber ? 'Справа № ' + e.courtNumber : 'Судове засідання')
      : (!e.restricted && e.title) || 'Офісна зустріч';
  const placeOf = (e) =>
    e.type === 'hearing'
      ? [courtLabel(e), !e.restricted && e.location].filter(Boolean).join(' · ')
      : e.room;
  const when = (e) => [prettyDay(e.day, day), clock(e.startMs)].join(' · ');
  const eventClass = (e) => (e.automatic ? 'dsa-hearing' : e.type);
  const weekTitle = (days) =>
    short.format(noon(days[0].date)) + ' – ' + short.format(noon(days[6].date));
  const dateText = (e) => (e.day === day ? '' : prettyDay(e.day, day));
  const status = (e) =>
    e.startMs <= now && e.endMs > now ? 'Триває' : e.endMs <= now ? 'Завершено' : '';
  const matterTitle = (m) => [m.number, m.title].filter(Boolean).join(' · ');
  function list(rows, card, render, blank, tailAction = '') {
    if (!rows.length) return blank;
    const expanded = ui.expanded(card.id);
    const content = rows
      .slice(0, expanded ? undefined : card.limit)
      .map(render)
      .join('');
    if (rows.length <= card.limit) return content;
    return (
      content +
      `<div class="panel-tail dashboard-matters-tail"><span>${expanded ? 'Усього ' + rows.length : 'Показано ' + card.limit + ' із ' + rows.length}</span>
      ${button((expanded ? 'Згорнути' : 'Показати всі') + icon('down'), 'dashboard-expand', `data-widget="${card.id}" aria-expanded="${expanded}"`, 'link day-expand')}${tailAction}</div>`
    );
  }

  function summary() {
    const late = tasks.filter(overdue).length;
    const metric = (module, glyph, count, title, detail, action = 'nav', warn = false) =>
      !permits(module)
        ? ''
        : button(
            `<i>${icon(glyph)}</i><span><strong>${esc(title)}</strong><small>${esc(detail)}</small></span><b>${count}</b>`,
            action,
            `data-route="${module}" title="${esc(title + ' · ' + detail)}" aria-label="${esc(title + ' · ' + count + ' · ' + detail)}"`,
            'day-stat stat-' + module + (warn ? ' overdue' : ''),
          );
    const upcoming = (events) => {
      const next = events.find((e) => e.endMs > now);
      return next
        ? next.startMs <= now
          ? 'триває зараз'
          : 'о ' + clock(next.startMs)
        : events.length
          ? 'усі завершено'
          : 'немає подій';
    };
    const favorites = prioritized.filter((r) => state.favoriteMatterIds?.includes(r.matter.id)).length;
    const due = tasks.filter((t) => t.due === day).length;
    return {
      className: 'day-summary-widget',
      body: `<div class="day-kpis">
      ${metric('matters', 'matters', prioritized.length, 'Активні справи', favorites ? 'Обрані · ' + favorites : filtered ? 'За фільтром' : 'Моя команда', 'dashboard-matters-all')}
      ${metric('hearings', 'calendar', todayHearings.length, 'Засідання', 'Сьогодні · ' + upcoming(todayHearings))}
      ${metric('meetings', 'office', office.length, 'Зустрічі', 'Сьогодні · ' + upcoming(office))}
      ${metric('tasks', 'tasks', tasks.length, 'Мої завдання', late ? late + ' прострочено' : due ? 'На сьогодні · ' + due : 'Немає строків на сьогодні', 'dashboard-tasks-all', !!late)}
    </div>`,
    };
  }

  function eventRow(e) {
    const hearing = e.type === 'hearing',
      title = titleOf(e),
      place = placeOf(e);
    const num = !e.restricted && (matter(e)?.courtNumber || e.courtNumber);
    const source = e.automatic ? '<b class="day-source">ДСА</b>' : '';
    const time = clock(e.startMs),
      date = dateText(e);
    const facts = hearing
      ? ['У суді: ' + userName(e.advocateId), num && '№ ' + num]
      : [e.participants && 'Учасники · ' + e.participants, 'Організатор · ' + userName(e.creatorId)];
    const stateLabel = status(e);
    return `<button type="button" class="agenda-row work-event ${eventClass(e)} ${stateLabel === 'Завершено' ? 'elapsed' : ''}" data-event-id="${esc(e.id)}" data-action="event-detail" ${eventAttr(e)}>
      <span class="agenda-time">${date ? `<small class="agenda-date">${esc(date)}</small>` : ''}<strong>${time}</strong><small>${e.end ? clock(e.endMs) : ''}</small></span>
      <span class="agenda-marker"></span><span class="agenda-content"><span class="agenda-title" title="${esc(title)}">${source}${esc(title)}</span>
      <span class="agenda-meta event-facts">${[
        place,
        ...facts.filter((info) => info && info !== title.replace(/^Справа /, '')),
      ]
        .filter(Boolean)
        .map((info) => `<span title="${esc(info)}">${esc(info)}</span>`)
        .join('')}</span></span>
      ${stateLabel ? `<small class="day-event-state">${stateLabel}</small>` : icon('chevron')}</button>`;
  }

  function taskRow(t) {
    const late = overdue(t),
      m = matter(t),
      due = prettyDay(t.due, day) + (t.dueTime ? ' · ' + t.dueTime : '');
    const sub = m ? matterTitle(m) : 'Особисте завдання';
    return `<div class="task-row work-task ${late ? 'due-soon' : t.due === day ? 'due-today' : ''}">
      <input class="task-check" type="checkbox" data-task="${esc(t.id)}" aria-label="Виконано · ${esc(t.title)}" ${!t.canEdit ? 'disabled' : ''}>
      <div class="task-content"><div class="task-heading">${button(esc(t.title), t.canEdit ? 'edit' : 'dashboard-view-task', `data-table="tasks" data-id="${esc(t.id)}" title="${esc(t.title)}"`, 'link task-title')}${taskPriorityBadge(t, true)}</div>
        <div class="work-task-meta"><span class="task-date ${late ? 'overdue' : ''}">${late ? icon('clock') : ''}${esc(due)}</span>
        ${m && permits('matters') ? button(esc(sub), 'open-matter', `data-id="${esc(m.id)}" title="${esc(sub)}"`, 'link day-subject') : `<span class="day-subject">${esc(sub)}</span>`}</div>
      </div></div>`;
  }

  function matterRow({ matter: m, reason }) {
    const r = reason,
      label =
        r.kind === 'task'
          ? r.overdue
            ? 'Прострочено'
            : 'Строк'
          : r.kind === 'hearing'
            ? 'Засідання'
            : r.kind === 'meeting'
              ? 'Зустріч'
              : 'Оновлено';
    const date = r.ongoing
      ? 'Триває зараз'
      : prettyDay(r.at, day) +
        (r.kind === 'task' && r.time
          ? ' · ' + r.time
          : ['hearing', 'meeting'].includes(r.kind)
            ? ' · ' + clock(r.at)
            : '');
    const hint = label + ' · ' + date + (r.kind === 'task' && r.title ? ' · ' + r.title : '');
    return `<button type="button" class="dashboard-matter-row work-matter" data-action="open-matter" data-id="${esc(m.id)}">
      <span class="work-reference">${esc(m.number || '—')}</span><span class="work-matter-label"><strong class="dashboard-matter-title" title="${esc(m.title)}">${esc(m.title)}</strong>
      <small class="dashboard-matter-stage" title="${esc(m.stage)}">${esc(m.stage || '')}</small></span>
      <span class="dashboard-matter-reason ${r.overdue ? 'overdue' : ''}" title="${esc(hint)}" aria-label="${esc(hint)}"><small>${esc(label)}</small><strong>${esc(date)}</strong></span>
      ${icon('chevron')}</button>`;
  }

  function next(card) {
    const event = nextEvent(agenda, card.mode),
      active = event && event.startMs <= now;
    const title = active ? 'Триває зараз' : 'Найближча подія';
    const headerTime = `<span class="day-time-now">Київ · ${clock(now)}</span>`;
    if (!event) {
      return {
        title,
        actions: headerTime,
        body: `<div class="day-feature empty">
        <strong>Подій не заплановано</strong><div class="day-feature-actions">
        ${permits('hearings') && card.mode !== 'meetings' ? actions('Засідання', 'new-hearing') : ''}
        ${permits('meetings') && card.mode !== 'hearings' ? actions('Зустріч', 'new-meeting') : ''}</div></div>`,
      };
    }
    const mins = Math.max(1, Math.ceil((event.startMs - now) / 60000));
    const count = active
      ? 'Ще ' + duration(Math.max(1, Math.ceil((event.endMs - now) / 60000)))
      : event.day === day
        ? 'Через ' + duration(mins)
        : prettyDay(event.day, day);
    const advocate =
      filtered && event.type === 'hearing' && event.advocateId && event.advocateId !== 'unassigned'
        ? userName(event.advocateId)
        : '';
    const txt = titleOf(event),
      place = [advocate, placeOf(event)].filter(Boolean).join(' · ');
    return {
      title,
      actions: headerTime,
      body: `<button type="button" class="day-feature" data-action="event-detail" ${eventAttr(event)}>
      <span class="day-feature-time"><strong>${clock(event.startMs)}</strong>${event.end ? ' – ' + clock(event.endMs) : ''}
        <small>${esc(count)}</small></span>
      <strong class="day-feature-title" title="${esc(txt)}">${esc(txt)}</strong>
      <span class="day-feature-info" title="${esc(place)}">${event.automatic ? '<b class="day-source">ДСА</b>' : ''}${icon(event.type === 'hearing' ? 'building' : 'office')}${esc(place || (event.type === 'hearing' ? 'Засідання' : 'Зустріч'))}</span>
      <span class="day-feature-arrow">${icon('chevron')}</span>
    </button>`,
    };
  }

  function miniEvent(row) {
    const task = row.type === 'task',
      text = task ? row.title : titleOf(row);
    const a = task ? (row.canEdit ? 'edit' : 'dashboard-view-task') : 'event-detail';
    const attributes = task ? `data-table="tasks" data-id="${esc(row.id)}"` : eventAttr(row);
    const time = task ? row.dueTime || 'Без часу' : clock(row.startMs);
    return `<button class="day-mini ${task ? 'task' : eventClass(row)} ${row.endMs <= now ? 'elapsed' : ''}" data-action="${a}" ${attributes} type="button">
      ${icon(task ? 'tasks' : row.type === 'hearing' ? 'calendar' : 'office')}<time>${esc(time)}</time>
      <span title="${esc(text)}">${row.automatic ? '<b class="day-source">ДСА</b>' : ''}${esc(text)}</span>${icon('chevron')}</button>`;
  }

  function planner(card) {
    const choice = ui.planner(day),
      days = plannerWeek(agenda, card.mode, choice.first);
    const current = days.find((d) => d.date === choice.day) || days[0];
    const move = (offset, glyph, caption) =>
      button(
        icon(glyph),
        'dashboard-week',
        `data-offset="${offset}" aria-label="${caption}" title="${caption}"`,
        'day-icon',
      );
    const tools = `<div class="day-week-tools">${move(-7, 'arrow', 'Попередні 7 днів')}
      ${button(esc(weekTitle(days)), 'dashboard-week', 'data-offset="0" aria-label="Повернутися до сьогодні" title="Повернутися до сьогодні"', 'link day-week-range')}
      ${move(7, 'chevron', 'Наступні 7 днів')}</div>`;
    const chooser = `<div class="day-week" role="group" aria-label="Вибір дня">${days
      .map(({ date, items }) => {
        const dow = noon(date).getUTCDay();
        const title =
          full.format(noon(date)) +
          ' · ' +
          items.length +
          ' ' +
          plural(items.length, ['запис', 'записи', 'записів']);
        const dots = ['hearing', 'meeting', 'task']
          .flatMap((type) => (items.some((e) => e.type === type) ? [`<i class="${type}"></i>`] : []))
          .join('');
        return button(
          `<small>${weekday[dow]}</small><strong>${Number(date.slice(-2))}</strong><span class="day-dots">${dots}</span>`,
          'dashboard-day',
          `data-date="${date}" title="${esc(title)}" aria-label="${esc(title)}" aria-pressed="${date === current.date}" ${date === day ? 'aria-current="date"' : ''}`,
          'day-date' + (dow === 6 || !dow ? ' weekend' : ''),
        );
      })
      .join('')}</div>`;
    const create =
      permits('meetings') && !['hearings', 'tasks'].includes(card.mode)
        ? actions('Зустріч', 'new-meeting', `data-date="${current.date}"`)
        : permits('hearings') && card.mode !== 'tasks'
          ? actions('Засідання', 'new-hearing', `data-date="${current.date}"`)
          : permits('tasks')
            ? actions('Завдання', 'new-task', `data-date="${current.date}"`)
            : '';
    const toggle =
      current.items.length > card.limit
        ? button(
            ui.expanded('planner') ? 'Згорнути' : 'Ще ' + (current.items.length - card.limit),
            'dashboard-expand',
            `data-widget="planner" aria-expanded="${ui.expanded('planner')}"`,
            'link day-week-toggle day-expand',
          )
        : '';
    const shown = ui.expanded('planner') ? current.items : current.items.slice(0, card.limit);
    return {
      title: toggle ? 'План на тиждень' : undefined,
      actions: toggle + tools,
      body:
        chooser +
        `<div class="day-plans" aria-live="polite">${shown.length ? shown.map(miniEvent).join('') : empty('calendar', 'На цей день записів немає', create)}</div>`,
    };
  }

  function progress(card) {
    const { done, remaining, percent, total, late } = taskProgress(agenda, card.mode);
    const caption =
      card.mode === 'week'
        ? 'Строк у найближчі 7 днів'
        : card.mode === 'all'
          ? 'Усі мої завдання'
          : 'Строк сьогодні';
    return {
      actions: goTasks,
      body: `<div class="day-progress">
      <div class="day-ring" style="--done:${percent}%" role="img" aria-label="Виконано ${done} із ${total}"><b>${total ? percent + '%' : '—'}</b><small>${done} із ${total}</small></div>
      <div class="day-ring-info"><b>${caption}</b>
        <div><i></i>Виконано<strong>${done}</strong></div>
        <div><i></i>Залишилося<strong>${remaining}</strong></div>
        ${late ? `<div class="overdue"><i></i>Прострочено<strong>${late}</strong></div>` : ''}
        ${!remaining ? actions('Завдання', 'new-task') : ''}
      </div></div>`,
    };
  }

  function gaps(card) {
    const selected = ui.gapDay(day),
      tomorrow = shiftDate(day, 1);
    const buttons = [day, tomorrow]
      .map((date) =>
        button(
          prettyDay(date, day),
          'dashboard-gap-day',
          `data-date="${date}" aria-pressed="${date === selected}"`,
          'link',
        ),
      )
      .join('');
    const rows = availableIntervals(agenda, card, selected, state.settings?.rooms || []);
    const hours = [card.from ?? 9, card.to ?? 18]
      .map((h) => String(h).padStart(2, '0') + ':00')
      .join('–');
    const caption = `<p class="day-hint">Мій розклад · ${hours} · Київ</p>`;
    return {
      actions: `<div class="day-choice">${buttons}</div>`,
      body:
        caption +
        list(
          rows,
          card,
          (row) => {
            const time = clock(row.start) + ' – ' + clock(row.end);
            const detail = row.room
              ? `${row.room} · ${duration(row.duration)}`
              : 'Немає вільної кімнати';
            const action = row.room
              ? button(
                  icon('plus') +
                    'Зустріч' +
                    (row.bookingStart !== row.start ? ' о ' + clock(row.bookingStart) : ''),
                  'dashboard-book',
                  `data-start="${row.bookingStart}" title="${esc(detail)}" aria-label="Запланувати зустріч о ${clock(row.bookingStart)} · ${esc(detail)}"`,
                  'link',
                )
              : '';
            return `<div class="day-slot"><div><strong>${time}</strong><small>${duration(Math.round((row.end - row.start) / 60000))}${!row.room ? ' · ' + detail : ''}</small></div>${action}</div>`;
          },
          empty('clock', 'Немає вільних проміжків потрібної тривалості'),
        ),
    };
  }

  function clashes(card) {
    const period = card.mode === 'today' ? 'Сьогодні' : card.mode === 'month' ? '30 днів' : '7 днів';
    return {
      actions: `<span class="day-period">${period}</span>`,
      body: list(
        agendaClashes(agenda, card.mode),
        card,
        (p) => `<div class="day-pair">
        <strong>${esc(prettyDay(dateKey(p.start), day))} · ${clock(p.start)} – ${clock(p.end)}</strong>
        ${miniEvent(p.a)}${miniEvent(p.b)}
        ${p.a.automatic || p.b.automatic ? '<small>Тривалість засідання ДСА орієнтовна</small>' : ''}</div>`,
        empty('check', 'У моєму розкладі немає збігів'),
      ),
    };
  }

  function prep(card) {
    const last = shiftDate(day, card.mode === 'tomorrow' ? 1 : card.mode === 'month' ? 29 : 6);
    const matches = openHearings.filter((e) => e.day <= last && matter(e));
    return {
      actions: nav('Календар', 'hearings'),
      body: list(
        matches,
        card,
        (e) => {
          const m = matter(e),
            num = m.courtNumber;
          return `<div class="day-prep ${e.automatic ? 'dsa-hearing' : ''}">
        <div>${button(icon('calendar') + esc(when(e)), 'event-detail', eventAttr(e), 'link')}
          ${num ? button('№ ' + esc(num) + icon('copy'), 'copy-court', `data-id="${esc(m.id)}" title="Скопіювати номер справи"`, 'link day-copy') : ''}</div>
        <div>${button(esc(matterTitle(m)), 'open-matter', `data-id="${esc(m.id)}" title="${esc(m.title)}"`, 'link day-open')}
        ${permits('tasks') && m.canWrite ? actions('Завдання', 'new-task', `data-matter="${esc(m.id)}"`) : ''}</div>
        <small>${e.automatic ? '<b class="day-source">ДСА</b>' : ''}${esc(placeOf(e))}</small>
      </div>`;
        },
        empty('calendar', 'Немає найближчих засідань у моїх справах'),
      ),
    };
  }

  function notes(card) {
    const rows = (state.notes || [])
      .filter(
        (n) =>
          selection.showNote(n) &&
          !n.archived &&
          (card.mode === 'pinned'
            ? n.pinned
            : card.mode === 'mine'
              ? n.creatorId === state.actor.id
              : true),
      )
      .sort((a, b) =>
        String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)),
      );
    return {
      actions: actions('Нотатка', 'new-note'),
      body: list(
        rows,
        card,
        (n) => {
          const title = n.title || 'Без назви',
            at = n.updatedAt || n.createdAt;
          return button(
            icon(n.pinned ? 'star' : 'document') +
              `<span title="${esc(title)}">${esc(title)}</span><small>${at ? esc(prettyDay(at, day)) : ''}</small>`,
            'open-note',
            `data-id="${esc(n.id)}"`,
            'day-note',
          );
        },
        empty('document', card.mode === 'pinned' ? 'Закріплених нотаток немає' : 'Нотаток ще немає'),
      ),
    };
  }

  function unattended(card) {
    return {
      actions: goMatters,
      body:
        `<p class="day-hint">Без відкритих завдань і майбутніх подій у доступному розкладі</p>` +
        list(
          mattersWithoutPlan(state, agenda, card.mode),
          card,
          (
            m,
          ) => `<div class="day-slot">${button(esc(matterTitle(m)), 'open-matter', `data-id="${esc(m.id)}" title="${esc(m.title)}"`, 'link day-open')}
        ${m.canWrite ? actions('Завдання', 'new-task', `data-matter="${esc(m.id)}"`) : ''}</div>`,
          empty('check', 'Справ без плану немає'),
        ),
    };
  }

  function events(card) {
    let rows = [],
      actions = '',
      blank = '',
      title;
    const calendar =
      permits('hearings') && (card.mode !== 'meetings' || !permits('meetings'))
        ? 'hearings'
        : 'meetings';
    if (card.id === 'hearings') {
      rows =
        card.mode === 'today'
          ? todayHearings.filter((e) => e.endMs > now)
          : card.mode === 'own'
            ? openHearings.filter((e) => e.own)
            : openHearings;
      if (card.mode === 'own') title = 'Мої засідання';
      else if (filtered) title = 'Засідання за фільтром';
      actions = nav('Календар', 'hearings');
      blank =
        card.mode === 'today' ? 'На сьогодні засідань більше немає' : 'Немає запланованих засідань';
    } else if (card.id === 'office') {
      rows =
        card.mode === 'mine'
          ? office.filter((e) => e.own)
          : card.mode === 'upcoming'
            ? office.filter((e) => e.endMs > now)
            : office;
      actions = nav('Бронювання', 'meetings');
      blank =
        card.mode === 'upcoming' ? 'Найближчих зустрічей сьогодні немає' : 'Зустрічей на сьогодні немає';
    } else if (card.id === 'timeline') {
      rows = [...todayHearings, ...office]
        .filter((e) => card.mode === 'all' || e.endMs > now)
        .sort((a, b) => a.startMs - b.startMs);
      actions = nav('Календар', calendar);
      blank = 'Подій на сьогодні немає';
    } else if (card.id === 'week') {
      const last = shiftDate(day, 6);
      rows = agendaForMode(agenda, card.mode).filter((e) => e.endMs > now && e.day <= last);
      actions = nav('Календар', calendar);
      blank = 'Немає подій на найближчі 7 днів';
    }
    return {
      title,
      actions,
      className: 'dashboard-' + card.id,
      body: list(rows, card, eventRow, empty(card.id === 'office' ? 'office' : 'calendar', blank)),
    };
  }

  function assignments(card) {
    const late = card.mode === 'overdue';
    const rows =
      card.id === 'deadlines'
        ? tasks
            .filter((t) => t.due && overdue(t) === late)
            .sort(
              (a, b) =>
                a.due.localeCompare(b.due) || (a.dueTime || '24:00').localeCompare(b.dueTime || '24:00'),
            )
        : card.mode === 'today'
          ? tasks.filter((t) => t.due === day)
          : card.mode === 'priority'
            ? tasks.filter((t) => ['Високий', 'Терміновий'].includes(t.priority))
            : tasks;
    const blank =
      card.id === 'tasks'
        ? card.mode === 'all'
          ? 'Немає відкритих завдань'
          : 'Завдань за цим фільтром немає'
        : late
          ? 'Прострочених завдань немає'
          : 'Найближчих строків немає';
    return {
      className: 'dashboard-tasks',
      actions: goTasks,
      body: list(rows, card, taskRow, empty('check', blank)),
    };
  }

  function matters(card) {
    let rows = prioritized,
      blank = 'Справ за цим фільтром немає';
    const changedAt = (m) => m.updatedAt || m.createdAt || '';
    const changedRow = (m) => ({ matter: m, reason: { kind: 'updated', at: changedAt(m) } });
    if (card.id === 'pinned') {
      const reasons = new Map(prioritized.map((row) => [row.matter.id, row]));
      rows = [...(state.favoriteMatterIds || [])].reverse().flatMap((id) => {
        const m = matterMap.get(id);
        return m && selection.visible.has(id) && (card.mode !== 'active' || m.status !== 'Закрита')
          ? [reasons.get(id) || changedRow(m)]
          : [];
      });
      blank = 'Позначте справу зірочкою в її картці або списку';
    } else if (card.id === 'recent') {
      const first = shiftDate(day, card.mode === 'month' ? -29 : -6);
      rows = state.matters
        .filter((m) => selection.visible.has(m.id))
        .flatMap((m) => {
          const time = Date.parse(changedAt(m));
          return time <= now && dateKey(time) >= first ? [{ ...changedRow(m), time }] : [];
        })
        .sort((a, b) => b.time - a.time);
      blank = 'За цей період у вибраних справах змін немає';
    } else if (card.mode === 'favorites')
      rows = prioritized.filter((r) => state.favoriteMatterIds?.includes(r.matter.id));
    else if (card.mode === 'recent')
      rows = [...prioritized].sort((a, b) =>
        String(changedAt(b.matter)).localeCompare(String(changedAt(a.matter))),
      );
    return {
      className: 'dashboard-matters',
      actions: goMatters,
      body: list(rows, card, matterRow, empty('matters', blank)),
    };
  }

  function focus(card) {
    const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
    const maps = { hearings: byId(openHearings), meetings: byId(meetings), tasks: byId(tasks) };
    const rows = currentNotifications(scoped, now).flatMap((item) => {
      const row = maps[item.table]?.get(item.id);
      if (!row) return [];
      if (item.table === 'tasks')
        return overdue(row) || (card.mode !== 'overdue' && row.due === day) ? [row] : [];
      return card.mode === 'overdue' ? [] : [row];
    });
    return {
      className: 'dashboard-focus',
      actions: button(
        'Нагадування' + icon('chevron'),
        'dashboard-reminders',
        'title="Нагадування" aria-label="Нагадування"',
        'link day-nav',
      ),
      body: list(
        rows,
        card,
        (row) => (row.type === 'hearing' || row.type === 'meeting' ? eventRow(row) : taskRow(row)),
        empty(
          'check',
          card.mode === 'overdue' ? 'Прострочених завдань немає' : 'Невідкладних записів немає',
        ),
      ),
    };
  }

  const renderers = {
    summary,
    next,
    planner,
    gaps,
    progress,
    prep,
    notes,
    unattended,
    clashes,
    focus,
    hearings: events,
    week: events,
    timeline: events,
    office: events,
    tasks: assignments,
    deadlines: assignments,
    matters,
    pinned: matters,
    recent: matters,
    shortcuts: (card, layout) => ({
      className: 'dashboard-shortcuts',
      body: ui.shortcutButtons(layout, card),
    }),
  };
  return (card, layout) => renderers[card.id]?.(card, layout);
}

// Recompute suggested slots before opening an ordinary, editable meeting form.
export function dashboardBooking(state, ui, start, now = Date.now()) {
  const card = state.dashboardLayout?.widgets.find((c) => c.id === 'gaps' && c.visible);
  if (!card || !state.permissions.modules.includes('meetings')) return null;
  const agenda = dashboardAgenda(state, now);
  const free = availableIntervals(agenda, card, ui.gapDay(agenda.day), state.settings.rooms);
  const row = free.find((r) => r.bookingStart === start && r.room);
  if (!row) return null;
  return {
    start: new Date(start).toISOString(),
    end: new Date(start + row.duration * 60000).toISOString(),
    room: row.room,
  };
}
