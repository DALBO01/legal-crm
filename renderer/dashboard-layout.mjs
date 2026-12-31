import {
  DASHBOARD_WIDGETS,
  DASHBOARD_ACCENTS,
  DASHBOARD_PRESETS,
  DASHBOARD_TEMPLATES,
  DASHBOARD_WIDTHS,
  DASHBOARD_TOOLBAR_LIMIT,
  dashboardShortcuts,
  supportsDashboardShortcut,
  normalizeDashboardLayout,
  moveDashboardItem,
  dashboardWidgetLimit,
  restoreDashboardPlacement,
  applyDashboardTemplate,
} from '../src/dashboard-layout.mjs';
import { dateKey, shiftDate } from '../src/kyiv-calendar.mjs';
import { LEX_THEMES } from '../src/lex.mjs';
import { scopeButton } from './dashboard-scope.mjs';
import { mountDashboardGrid, bindDashboardGestures } from './dashboard-gestures.mjs';

const symbols = {
  focus: 'bell',
  hearings: 'calendar',
  tasks: 'tasks',
  matters: 'matters',
  office: 'office',
  timeline: 'clock',
  shortcuts: 'external',
  summary: 'board',
  week: 'calendar',
  deadlines: 'clock',
  pinned: 'star',
  recent: 'restore',
  next: 'clock',
  planner: 'calendar',
  gaps: 'clock',
  prep: 'building',
  progress: 'tasks',
  notes: 'document',
  clashes: 'bell',
  dsa: 'building',
  unattended: 'matters',
};
const descriptions = {
  focus: 'Строки, найближчі події та зміни, що потребують рішення',
  hearings: 'Час, суд і справа для найближчих засідань',
  tasks: 'Власні завдання, пріоритети й строки',
  matters: 'Активні справи та найближча дія',
  office: 'Бронювання переговорної й кабінетів',
  timeline: 'Засідання та зустрічі в порядку часу',
  shortcuts: 'Робочі дії, сервіси та власні посилання',
  summary: 'Кількість справ, подій і відкритих завдань',
  week: 'Найближчі засідання та власні зустрічі на сім днів',
  deadlines: 'Найближчі або пропущені строки завдань',
  pinned: 'Справи, які ви позначили зірочкою',
  recent: 'Справи команди, які нещодавно змінилися',
  next: 'Час до початку події або до її завершення',
  planner: 'Події та строки на кожен день тижня',
  progress: 'Частка виконаних завдань за вибраний період',
  gaps: 'Вільні проміжки для зустрічі у вашому розкладі',
  clashes: 'Мої засідання й зустрічі, що збігаються в часі',
  prep: 'Засідання з номером справи й переходом до завдань',
  dsa: 'Автоматично додані засідання з розкладу судів',
  notes: 'Останні або закріплені нотатки',
  unattended: 'Активні справи без завдань та майбутніх подій',
};
const skins = { water: 'Вода', iris: 'Ірис', tide: 'М’ята', paper: 'Папір' };
const groups = {
  schedule: [
    'next',
    'planner',
    'hearings',
    'office',
    'timeline',
    'week',
    'clashes',
    'gaps',
    'dsa',
    'prep',
  ],
  work: [
    'tasks',
    'progress',
    'deadlines',
    'focus',
    'matters',
    'pinned',
    'recent',
    'unattended',
    'notes',
  ],
  other: ['summary', 'shortcuts'],
};
const presets = Object.entries(DASHBOARD_PRESETS);
const sliders =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3m6 0h9M3 17h9m6 0h3"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/></svg>';
const glyphUndo =
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5-5 5 5 5M4 10h10a6 6 0 0 1 6 6v3"/></svg>';

export function createDashboardLayoutUI({ getState, button, icon, esc, refresh, save, toast }) {
  let draft = null,
    profile = '',
    opened = '',
    pending = false,
    pane = '',
    preview = '',
    size = 'standard',
    category = 'all';
  let selectedDay = '',
    weekStart = '',
    gapSelected = '',
    displayDay = '',
    entered = false,
    activeGrid,
    gridBinding,
    stopGestures;
  let quickQuery = '',
    quickFilter = 'all',
    catalogQuery = '';
  const undo = [],
    redo = [],
    expanded = new Set();
  const canEdit = () => true;
  const buttons = () => dashboardShortcuts(getState().personalLinks);
  const supports = (item) => supportsDashboardShortcut(item, getState());
  const prefersLess = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const permitted = (id) => getState().permissions.modules.includes(id);
  function available(id) {
    if (!Object.hasOwn(DASHBOARD_WIDGETS, id)) return false;
    if (['timeline', 'week', 'next', 'clashes'].includes(id))
      return permitted('hearings') || permitted('meetings');
    if (id === 'planner' || id === 'focus') return ['tasks', 'hearings', 'meetings'].some(permitted);
    if (id === 'prep') return permitted('hearings') && permitted('matters');
    if (id === 'dsa')
      return ['leader', 'lawyer'].includes(getState().actor.role) && permitted('hearings');
    if (id === 'unattended') return ['matters', 'tasks', 'hearings', 'meetings'].every(permitted);
    if (id === 'summary') return ['matters', 'tasks', 'hearings', 'meetings'].some(permitted);
    return !DASHBOARD_WIDGETS[id].module || permitted(DASHBOARD_WIDGETS[id].module);
  }
  function allowedModes(card) {
    const modes = DASHBOARD_WIDGETS[card.id].modes || [];
    if (!['next', 'planner', 'week', 'focus'].includes(card.id)) return modes;
    return modes.filter(([mode]) => {
      if (mode === 'overdue') return permitted('tasks');
      return !['tasks', 'hearings', 'meetings'].includes(mode) || permitted(mode);
    });
  }
  function endEdit() {
    draft = null;
    opened = '';
    pane = '';
    pending = false;
    preview = '';
    size = 'standard';
    category = 'all';
    quickQuery = '';
    quickFilter = 'all';
    catalogQuery = '';
    undo.length = redo.length = 0;
  }
  function reset() {
    endEdit();
    profile = '';
    entered = false;
    displayDay = selectedDay = gapSelected = weekStart = '';
    expanded.clear();
  }
  function layout() {
    const state = getState(),
      id = state.actor.id;
    if (profile !== id) {
      reset();
      profile = id;
    }
    const day = dateKey();
    if (displayDay !== day) {
      displayDay = day;
      selectedDay = weekStart = gapSelected = '';
      expanded.clear();
    }
    return normalizeDashboardLayout(draft || state.dashboardLayout, state.personalLinks);
  }
  function amend(next) {
    if (!draft || pending) return;
    undo.push(draft);
    if (undo.length > 50) undo.shift();
    redo.length = 0;
    draft = normalizeDashboardLayout(next, getState().personalLinks);
  }
  function updateCard(id, patch) {
    const current = layout();
    amend({ ...current, widgets: current.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) });
    expanded.delete(id);
  }
  const editButton = (label, action, attrs = '', extra = '') =>
    button(label, 'dashboard-' + action, attrs, extra);
  const tiny = (glyph, action, title, attrs = '', extra = '') =>
    editButton(
      glyph,
      action,
      `title="${esc(title)}" aria-label="${esc(title)}" ${attrs}`,
      'day-icon ' + extra,
    );
  const moveButton = (id, dir, kind = 'widget', disabled = false) =>
    tiny(
      icon(dir < 0 ? 'arrow' : 'chevron'),
      'move',
      dir < 0 ? 'Перемістити вище' : 'Перемістити нижче',
      `data-widget="${esc(id)}" data-kind="${kind}" data-direction="${dir}" ${disabled ? 'disabled' : ''}`,
    );
  const input = (name, label, options, value) =>
    `<label><span>${label}</span><select name="${name}">${options
      .map(
        ([id, text]) =>
          `<option value="${esc(id)}" ${id === value ? 'selected' : ''}>${esc(text)}</option>`,
      )
      .join('')}</select></label>`;
  const pressed = (on) => `aria-pressed="${Boolean(on)}"`;

  function shortcutButton(item, header = false, primary = false) {
    const create = item.group === 'Створити';
    const label = item.label,
      tag = `<span>${esc(label)}</span>`;
    const attrs =
      item.action === 'open-service'
        ? `data-service="${esc(item.id)}"`
        : item.linkId
          ? `data-id="${esc(item.linkId)}"`
          : item.action === 'nav'
            ? `data-route="${item.module}"`
            : '';
    const glyph =
      create && header
        ? icon('plus') + '<i aria-hidden="true">' + icon(item.glyph) + '</i>'
        : icon(item.glyph);
    const name = (create ? 'Створити · ' : '') + label;
    return button(
      glyph + tag + (create && !header ? icon('plus') : ''),
      item.action,
      `${attrs} data-quick="${esc(item.id)}" title="${esc(name)}" aria-label="${esc(name)}"`,
      (primary ? 'primary ' : '') +
        (header ? 'day-head-action' : 'day-quick') +
        (create ? ' quick-create' : ''),
    );
  }

  function headerActions() {
    const current = layout();
    if (draft && canEdit())
      return (
        editButton('Скасувати', 'cancel') + editButton(icon('check') + 'Готово', 'save', '', 'primary')
      );
    const all = buttons(),
      items = current.toolbar.map((id) => all.find((item) => item.id === id)).filter(supports);
    const configure = canEdit()
      ? editButton(
          sliders + '<span>Налаштувати вигляд</span>',
          'customize',
          'aria-label="Налаштувати вигляд" title="Налаштувати вигляд"',
          'day-customize',
        )
      : '';
    return (
      (canEdit() ? scopeButton(getState(), button, esc) : '') +
      configure +
      items.map((item, i) => shortcutButton(item, true, i === items.length - 1)).join('')
    );
  }

  function shortcutButtons(current, card) {
    const all = new Map(buttons().map((item) => [item.id, item]));
    const selected = current.shortcuts
      .filter((row) => row.visible)
      .map((row) => all.get(row.id))
      .filter(supports);
    const section = (rows) =>
      `<div class="day-shortcuts" data-shape="${card.shape || 'rows'}">${rows.map((item) => shortcutButton(item)).join('')}</div>`;
    if (!selected.length)
      return `<div class="day-blank">${icon('external')}<span>Немає вибраних кнопок</span>${canEdit() ? editButton('Обрати кнопки', 'links', '', 'link') : ''}</div>`;
    return (
      section(selected.slice(0, card.limit)) +
      (selected.length > card.limit
        ? `<details class="day-shortcut-more" ${expanded.has('shortcuts') ? 'open' : ''}>
      <summary>Ще кнопки · ${selected.length - card.limit}</summary>${section(selected.slice(card.limit))}</details>`
        : '')
    );
  }
  function shortcutSettings(current) {
    const options = new Map(buttons().map((item) => [item.id, item]));
    const rows = current.shortcuts.filter((row) => supports(options.get(row.id)));
    const chosen = current.toolbar.map((id) => options.get(id)).filter(supports);
    const picks = chosen
      .map(
        (item, i) => `<div class="day-pick">
      ${moveButton(item.id, -1, 'toolbar', i === 0)}<span>${esc(item.label)}</span>${moveButton(item.id, 1, 'toolbar', i === chosen.length - 1)}
      ${tiny(icon('close'), 'unpin', 'Прибрати з верхнього рядка', `data-widget="${esc(item.id)}"`)}</div>`,
      )
      .join('');
    return `<div class="day-shortcut-settings">
      <div class="day-pick-label"><b>Угорі екрана · ${chosen.length} з ${DASHBOARD_TOOLBAR_LIMIT}</b>
        ${button(icon('plus') + 'Власне посилання', 'new-personal-link', '', 'link')}</div>
      <div class="day-picks">${picks || '<span>Оберіть до чотирьох кнопок у стовпці «Угорі».</span>'}</div>
      <div class="day-quick-search"><label>${icon('search')}<input type="search" aria-label="Знайти кнопку" placeholder="Знайти кнопку" value="${esc(quickQuery)}" data-day-find="quick"></label>
        <select name="quick-category" aria-label="Група кнопок">${[
          ['all', 'Усі кнопки'],
          ['selected', 'Вибрані'],
          ...[...new Set(rows.map((row) => options.get(row.id).group))].map((g) => [g, g]),
        ]
          .map(
            ([id, name]) =>
              `<option value="${id}" ${quickFilter === id ? 'selected' : ''}>${name}</option>`,
          )
          .join('')}</select></div>
      <div class="day-quick-table"><div class="day-shortcut-row day-quick-head"><span>Кнопка</span><span>Віджет</span><span>Угорі</span><span>Порядок</span></div>
      ${rows
        .map((row, index) => {
          const item = options.get(row.id),
            id = esc(row.id),
            label = esc(item.label),
            pin = current.toolbar.includes(row.id);
          return `<div class="day-shortcut-row" data-quick-row="${id}" data-group="${item.group}" data-find-text="${label}">
          <div class="day-quick-label">${icon(item.glyph)}<span>${label}<small>${item.group}</small></span>
          ${item.linkId ? button(icon('edit'), 'edit-personal-link', `data-id="${esc(item.linkId)}" aria-label="Редагувати посилання"`, 'day-icon') + button(icon('trash'), 'remove-personal-link', `data-id="${esc(item.linkId)}" aria-label="Видалити посилання"`, 'day-icon') : ''}</div>
          <input data-day-shortcut="${id}" aria-label="${label} · у віджеті" type="checkbox" ${row.visible ? 'checked' : ''}>
          <input data-day-pin="${id}" aria-label="${label} · угорі" type="checkbox" ${pin ? 'checked' : ''} ${!pin && chosen.length >= DASHBOARD_TOOLBAR_LIMIT ? 'disabled title="Спочатку звільніть місце вгорі"' : ''}>
          <div class="actions">${moveButton(row.id, -1, 'shortcut', index === 0)}${moveButton(row.id, 1, 'shortcut', index === rows.length - 1)}</div></div>`;
        })
        .join('')}<p class="day-no-find" hidden>Кнопок не знайдено</p></div></div>`;
  }

  function options(card, current) {
    if (!draft || opened !== card.id) return '';
    const spec = DASHBOARD_WIDGETS[card.id],
      modes = allowedModes(card);
    const widths = DASHBOARD_WIDTHS.map(([n, label]) => [n, n === 4 ? 'Уся ширина' : label + ' екрана']);
    const heights = [
      [0, 'За вмістом'],
      ...[144, 168, 192, 204, 216, 264, 288, 360, 396, 480, 600, 720].map((n) => [n, n + ' px']),
    ];
    if (!heights.some(([n]) => n === card.height)) heights.push([card.height, card.height + ' px']);
    const counts = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 15, 20];
    if (!counts.includes(card.limit)) counts.push(card.limit);
    counts.sort((a, b) => a - b);
    const hours = Array.from({ length: 18 }, (_, i) => [6 + i, String(6 + i).padStart(2, '0') + ':00']);
    const index = current.widgets.filter((row) => row.visible && available(row.id)).map((w) => w.id);
    return `<div class="day-widget-options" data-day-options="${card.id}"><div class="day-field-grid">
      ${input('span', 'Ширина', widths, card.span)}${input('height', 'Висота', heights, card.height)}
      ${input(
        'density',
        'Щільність',
        [
          ['compact', 'Компактна'],
          ['standard', 'Звичайна'],
          ['relaxed', 'Вільна'],
        ],
        card.density,
      )}
      ${card.id !== 'summary' && !spec.fixed ? input('limit', 'Кількість', [['auto', 'Автоматично'], ...counts.map((n) => [n, String(n)])], card.autoLimit ? 'auto' : card.limit) : ''}
      ${modes.length ? input('mode', 'Показувати', modes, card.mode) : ''}
      ${
        card.id === 'gaps'
          ? input(
              'from',
              'Робочий день з',
              hours.filter(([h]) => h < (card.to ?? 18)),
              card.from ?? 9,
            ) +
            input(
              'to',
              'До',
              hours.filter(([h]) => h > (card.from ?? 9)),
              card.to ?? 18,
            )
          : ''
      }
      ${
        card.id === 'shortcuts'
          ? input(
              'shape',
              'Кнопки',
              [
                ['rows', 'Іконки й текст'],
                ['tiles', 'Плитки'],
                ['icons', 'Лише іконки'],
              ],
              card.shape || 'rows',
            )
          : ''
      }
      ${input(
        'tone',
        'Оформлення',
        [
          ['glass', 'Скло'],
          ['tinted', 'Кольорове'],
          ['plain', 'Матове'],
        ],
        card.tone || 'glass',
      )}
      </div><div class="day-color-options" role="group" aria-label="Колір віджета">${Object.entries(
        DASHBOARD_ACCENTS,
      )
        .map(([key, title]) =>
          tiny(
            icon('check'),
            'accent',
            title,
            `data-accent="${key}" data-widget="${card.id}" ${pressed(key === (card.accent || 'auto'))}`,
            'day-color',
          ),
        )
        .join('')}</div>
      ${card.id === 'shortcuts' ? shortcutSettings(current) : ''}
      <div class="day-option-actions">
        ${moveButton(card.id, -1, 'widget', index[0] === card.id)}${moveButton(card.id, 1, 'widget', index.at(-1) === card.id)}
        ${editButton('Згорнути', 'collapse', `data-widget="${card.id}"`, 'link')}</div></div>`;
  }

  function editor(current) {
    const choice = (value, glyph, label) =>
      editButton(
        icon(glyph) + `<span>${label}</span>`,
        value,
        `aria-expanded="${pane === value}" aria-label="${label}" title="${label}"`,
        'day-tool ' + (value === 'gallery' ? 'day-add' : ''),
      );
    return `<div class="day-editor">
      ${choice('gallery', 'plus', 'Додати віджет')}${choice('templates', 'board', 'Макети')}${choice('buttons', 'external', 'Кнопки')}${choice('appearance', 'settings', 'Стиль')}
      <div class="day-edit-history">
        ${tiny(glyphUndo, 'undo', 'Скасувати зміну', undo.length ? '' : 'disabled')}
        ${tiny(glyphUndo, 'redo', 'Повторити зміну', redo.length ? '' : 'disabled', 'day-redo')}
      </div>
      ${editButton(icon('restore') + '<span>Повернути розташування</span>', 'restore-placement', 'title="Повернути розташування" aria-label="Повернути розташування"', 'day-restore')}
      </div>`;
  }

  function editorPanel(current, renderCard) {
    if (!pane) return '';
    const close = tiny(icon('close'), pane, 'Закрити панель');
    const panel = (title, body) =>
      `<section class="day-pane day-${pane}-pane" aria-label="${title}"><div class="day-pane-title"><h2>${title}</h2>${close}</div>${body}</section>`;
    if (pane === 'buttons') return panel('Швидкі кнопки', shortcutSettings(current));
    if (pane === 'templates') {
      const templates = Object.entries(DASHBOARD_TEMPLATES)
        .map(([id, item]) => {
          const tiles = item.rows
            .filter(([name]) => available(name))
            .slice(0, 6)
            .map(([, span]) => `<i style="grid-column:span ${Math.round(span * 3)}"></i>`)
            .join('');
          return editButton(
            `<span class="day-template-map" aria-hidden="true">${tiles}</span><b>${item.title}</b><small>${item.description}</small>`,
            'template',
            `data-template="${id}"`,
          );
        })
        .join('');
      return panel(
        'Приміряти макет',
        `<div class="day-template-list">${templates}</div><div class="day-pane-tip">
        <span>Макет змінить склад, порядок і розміри віджетів. Кнопки й фільтри збережуться.</span>
        ${editButton('Мій збережений вигляд', 'saved', '', 'link')}</div>`,
      );
    }
    if (pane === 'appearance') {
      const theme = LEX_THEMES.find((t) => t.id === getState().lex?.theme) || LEX_THEMES[0];
      return panel(
        'Оформлення екрана',
        `<div class="day-skins">${Object.entries(skins)
          .map(([id, label]) =>
            editButton(
              `<i></i>${label}${icon('check')}`,
              'skin',
              `data-skin="${id}" ${pressed(id === current.skin)}`,
            ),
          )
          .join('')}</div>
        <label class="day-motion day-lex-match"><input type="checkbox" data-day-theme ${current.followTheme ? 'checked' : ''}>Кольори теми LEXсиків <b>${esc(theme.name)}</b></label>
        <label class="day-motion"><input type="checkbox" data-day-motion ${current.motion ? 'checked' : ''}>Плавна поява віджетів під час входу</label>`,
      );
    }
    return gallery(current, renderCard);
  }

  function gallery(current, renderCard) {
    const cards = Object.values(groups)
      .flat()
      .filter(available)
      .map((id) => current.widgets.find((w) => w.id === id));
    const accepts = (card) =>
      category === 'all' ||
      (category === 'visible' ? card.visible : groups[category]?.includes(card.id));
    const filtered = cards.filter(accepts);
    const query = catalogQuery.trim().toLocaleLowerCase('uk');
    const matches = filtered.filter(({ id }) =>
      (DASHBOARD_WIDGETS[id].title + ' ' + descriptions[id]).toLocaleLowerCase('uk').includes(query),
    );
    if (!matches.some((w) => w.id === preview))
      preview = (matches.find((w) => !w.visible) || matches[0])?.id;
    const card = matches.find((w) => w.id === preview);
    const preset = DASHBOARD_PRESETS[size];
    const title = card && esc(DASHBOARD_WIDGETS[card.id].title);
    const controls = [
      ['all', 'Усі'],
      ['schedule', 'Розклад'],
      ['work', 'Робота'],
      ['visible', 'На екрані'],
    ];
    const categories = controls
      .map(([id, label]) =>
        editButton(label, 'category', `data-category="${id}" ${pressed(category === id)}`, 'link'),
      )
      .join('');
    const catalog = filtered
      .map((item) =>
        editButton(
          icon(symbols[item.id]) +
            '<span>' +
            esc(DASHBOARD_WIDGETS[item.id].title) +
            '</span>' +
            (item.visible ? icon('check') : ''),
          'preview',
          `data-widget="${item.id}" data-find-text="${esc(DASHBOARD_WIDGETS[item.id].title + ' ' + descriptions[item.id])}" aria-label="${esc(DASHBOARD_WIDGETS[item.id].title + (item.visible ? ' · на екрані' : ''))}" ${pressed(item.id === preview)}`,
        ),
      )
      .join('');
    return `<section class="day-gallery" aria-label="Галерея віджетів">
      <div class="day-gallery-tools"><label>${icon('search')}<input type="search" placeholder="Знайти віджет" data-day-find="catalog" aria-label="Знайти віджет" value="${esc(catalogQuery)}"></label>
      <div class="day-choice">${categories}</div>${tiny(icon('close'), 'gallery', 'Закрити галерею')}</div>
      <nav class="day-gallery-list" aria-label="Види віджетів">${catalog}<p class="day-no-find" ${catalog ? 'hidden' : ''}>Немає віджетів</p></nav>
      ${
        card
          ? `<div class="day-gallery-body"><div class="day-gallery-caption"><h3>${title}</h3><p>${descriptions[preview]}</p></div>
        <div class="day-gallery-stage"><div class="day-preview" data-size="${size}" data-day-preview="${preview}" data-preset="${size}" data-label="${title}" title="Перетягніть на сітку">
          ${widget({ ...card, ...preset }, current, renderCard, true)}</div></div>
        <div class="day-gallery-sizes" role="group" aria-label="Розмір віджета">${presets
          .map(([id, option]) =>
            editButton(
              `<i style="--w:${option.span / 4};--h:${(option.height || 150) / 396}"></i>${option.label}`,
              'size',
              `data-size="${id}" title="${option.label}" ${pressed(size === id)}`,
            ),
          )
          .join('')}</div>
        ${editButton(icon(card.visible ? 'check' : 'plus') + (card.visible ? 'Застосувати розмір' : 'Додати віджет'), 'show', `data-widget="${preview}"`, 'primary')}
      </div>`
          : ''
      }</section>`;
  }

  function widget(card, current, renderCard, sample = false) {
    const id = card.id,
      spec = DASHBOARD_WIDGETS[id],
      modes = allowedModes(card);
    const mode = modes.some(([key]) => key === card.mode) ? card.mode : modes[0]?.[0];
    const content = renderCard({ ...card, mode, limit: dashboardWidgetLimit(card) }, current);
    if (!content) return '';
    const editing = draft && canEdit() && !sample;
    const title = esc(content.title || spec.title);
    const menu = tiny(
      sliders,
      'options',
      'Налаштувати віджет ' + spec.title,
      `data-widget="${id}" aria-expanded="${opened === id}"`,
      'day-more',
    );
    const tag = sample ? 'div' : 'section';
    const attr = sample ? 'aria-hidden="true" inert' : `data-day-card="${id}" aria-label="${title}"`;
    const grips =
      editing && opened !== id
        ? ['left', 'right']
            .map(
              (edge) =>
                `<button type="button" class="day-resize" data-day-resize="${id}" data-edge="${edge}" aria-label="Змінити розмір віджета за ${edge === 'left' ? 'лівий' : 'правий'} кут" data-action="dashboard-options" data-widget="${id}"></button>`,
            )
            .join('')
        : '';
    const height = !sample && expanded.has(id) && !draft && id !== 'shortcuts' ? 0 : card.height;
    const rendered = `<${tag} class="panel day-widget ${content.className || ''} ${card.density === 'compact' ? 'day-dense' : ''} ${height && height < 156 ? 'day-short' : ''}"
      ${attr} data-widget-type="${id}" data-width="${card.width}" data-span="${card.span}" data-accent="${card.accent || 'auto'}" data-tone="${card.tone || 'glass'}"
      data-density="${card.density}" data-options-open="${opened === id && !sample}" style="--day-height:${height ? height + 'px' : 'auto'}">
      ${id === 'next' ? '<div class="day-water" aria-hidden="true"></div>' : ''}
      <div class="panel-title day-widget-title" ${editing ? `data-day-drag="${id}" title="Перетягніть віджет"` : ''}>
        <h3>${icon(symbols[id])}${title}</h3>
        <div class="actions">${editing ? tiny(icon('close'), 'hide', 'Приховати віджет ' + spec.title, `data-widget="${id}"`, 'day-hide') + menu : content.actions || ''}</div>
      </div>
      ${editing ? options(card, current) : ''}<div class="day-widget-content" ${editing ? 'inert' : ''}>${content.body}</div>${grips}</${tag}>`;
    if (!sample) return rendered;
    // Decorative previews have no actionable controls and never join the app's handlers.
    return rendered.replace(
      / data-(?:action|task|service|id|event-id|quick|table|route|date)="[^"]*"/gu,
      '',
    );
  }

  function view(renderCard) {
    const current = layout();
    if (!canEdit() && draft) {
      endEdit();
      return view(renderCard);
    }
    const visible = current.widgets.filter((card) => available(card.id) && card.visible);
    const cards = visible.map((card) => widget(card, current, renderCard)).join('');
    const tray = draft
      ? `<div class="day-editor-tray">${editor(current)}${editorPanel(current, renderCard)}</div>`
      : '';
    const add = canEdit()
      ? editButton('Додати віджет', draft ? 'gallery' : 'customize', '', 'link')
      : '';
    return `<div class="day-surface" data-skin="${current.skin}" data-motion="${current.motion}" data-follow-theme="${current.followTheme}">${tray}
      <div class="day-widget-grid ${draft ? 'day-editing' : ''}">${cards}</div>
      ${!cards ? `<div class="day-blank">${icon('board')}<span>Додайте віджети для свого робочого дня</span>${add}</div>` : ''}</div>`;
  }

  function filterOptions(root) {
    const quick = root.querySelector('.day-quick-table');
    if (quick) {
      const query = quickQuery.trim().toLocaleLowerCase('uk');
      const shown = [];
      for (const row of quick.querySelectorAll('[data-quick-row]')) {
        const matches =
          quickFilter === 'all' ||
          row.dataset.group === quickFilter ||
          (quickFilter === 'selected' && row.querySelector('input:checked'));
        row.hidden = !matches || !row.dataset.findText.toLocaleLowerCase('uk').includes(query);
        if (!row.hidden) shown.push(row);
      }
      shown.forEach((row, index) => {
        row.querySelector('[data-direction="-1"]').disabled = index === 0;
        row.querySelector('[data-direction="1"]').disabled = index === shown.length - 1;
      });
      quick.querySelector('.day-no-find').hidden = shown.length > 0;
    }
    const catalog = root.querySelector('.day-gallery-list');
    if (catalog) {
      let found = false;
      const query = catalogQuery.trim().toLocaleLowerCase('uk');
      for (const item of catalog.querySelectorAll('[data-find-text]')) {
        item.hidden = !item.dataset.findText.toLocaleLowerCase('uk').includes(query);
        if (!item.hidden) found = true;
      }
      catalog.querySelector('.day-no-find').hidden = found;
    }
  }

  const widgetSelector = (id) => `[data-day-card="${CSS.escape(id)}"]`;
  const optionSelector = (id) => widgetSelector(id) + ' .day-more';
  function repaint(id, focus, { move = true, reveal = false } = {}) {
    const before = new Map(
      [...document.querySelectorAll('[data-day-card]')].map((el) => [
        el.dataset.dayCard,
        el.getBoundingClientRect(),
      ]),
    );
    const scrollers = ['.day-gallery-list', '.day-quick-table', '.day-widget-options', '.day-pane'];
    const scrolls = scrollers.map((selector) => document.querySelector(selector)?.scrollTop);
    refresh();
    scrollers.forEach((selector, i) => {
      const element = document.querySelector(selector);
      if (element && scrolls[i] !== undefined) element.scrollTop = scrolls[i];
    });
    const target = id && document.querySelector(widgetSelector(id));
    if (reveal && target) {
      const workspace = target.closest('#workspace');
      const heading = workspace.querySelector('.dashboard-heading');
      const tray = workspace.querySelector('.day-editor-tray');
      const bottom = workspace.getBoundingClientRect().bottom;
      const top =
        workspace.getBoundingClientRect().top + heading.offsetHeight + (tray?.offsetHeight || 0) + 6;
      const rect = target.getBoundingClientRect();
      if (rect.top < top || rect.top + Math.min(rect.height, 160) > bottom)
        workspace.scrollTop += rect.top - top;
    }
    if (move && !prefersLess() && layout().motion) {
      for (const el of document.querySelectorAll('[data-day-card]')) {
        const previous = before.get(el.dataset.dayCard),
          next = el.getBoundingClientRect();
        if (!previous) continue;
        const x = previous.left - next.left,
          y = previous.top - next.top;
        if ((x || y) && Math.abs(y) < innerHeight * 0.7)
          el.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], {
            duration: 200,
            easing: 'ease-out',
          });
      }
    }
    const control = focus ? document.querySelector(focus) : target?.querySelector('.day-more');
    control?.focus({ preventScroll: true });
  }

  function moveRow(current, data) {
    const key = data.kind === 'shortcut' ? 'shortcuts' : data.kind === 'toolbar' ? 'toolbar' : 'widgets';
    const native = current[key],
      rows = key === 'toolbar' ? native.map((id) => ({ id })) : native;
    const allowed =
      key === 'shortcuts'
        ? new Set(
            [...document.querySelectorAll('[data-quick-row]:not([hidden])')].map(
              (row) => row.dataset.quickRow,
            ),
          )
        : new Set(
            buttons()
              .filter(supports)
              .map((row) => row.id),
          );
    const candidates = rows.filter((row) =>
      key === 'widgets' ? row.visible && available(row.id) : allowed.has(row.id),
    );
    const dir = Number(data.direction),
      id = data.widget,
      index = candidates.findIndex((row) => row.id === id),
      target = candidates[index + dir];
    if (index < 0 || !target || Math.abs(dir) !== 1) return;
    const moved = moveDashboardItem(rows, id, target.id, dir === 1);
    amend({ ...current, [key]: key === 'toolbar' ? moved.map((row) => row.id) : moved });
    const selector = `[data-action=dashboard-move][data-kind="${data.kind}"][data-widget="${CSS.escape(id)}"]`;
    repaint(key === 'widgets' ? id : null, selector + `[data-direction="${dir}"]`, {
      reveal: key === 'widgets',
    });
    const control = document.querySelector(selector + ':not(:disabled)');
    if (!control) return;
    if (!document.activeElement?.matches(selector)) control.focus({ preventScroll: true });
    if (key === 'shortcuts') control.scrollIntoView({ block: 'nearest' });
  }

  function revealDay(id) {
    const card = document.querySelector(widgetSelector(id));
    if (!card) return;
    const panel = card.querySelector('.day-plans') || card.querySelector('.day-widget-content');
    panel.scrollTop = 0;
    if (prefersLess() || !layout().motion) return;
    const choice = card.querySelector('[aria-pressed=true]');
    choice?.animate([{ transform: 'scale(.92)' }, { transform: 'none' }], {
      duration: 210,
      easing: 'cubic-bezier(.2,.8,.3,1)',
    });
    panel.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 190, easing: 'ease-out' });
  }

  async function handle(action, data) {
    if (!action.startsWith('dashboard-')) return false;
    const name = action.slice(10),
      id = data.widget,
      current = layout();
    const select = `[data-action="${action}"]`;
    if (!draft) {
      const day = dateKey();
      if (name === 'week') {
        const count = Number(data.offset);
        if (![-7, 0, 7].includes(count)) return true;
        const page = planner(day);
        weekStart = count ? shiftDate(page.first, count) : day;
        selectedDay = count ? shiftDate(page.day, count) : day;
        expanded.delete('planner');
        repaint(null, select + `[data-offset="${count}"]`, { move: false });
        revealDay('planner');
      } else if (name === 'day' || name === 'gap-day') {
        if (name === 'day') selectedDay = data.date;
        else gapSelected = data.date;
        expanded.delete(name === 'day' ? 'planner' : 'gaps');
        repaint(null, select + `[data-date="${data.date}"]`, { move: false });
        revealDay(name === 'day' ? 'planner' : 'gaps');
      } else if (name === 'expand') {
        if (expanded.has(id)) expanded.delete(id);
        else expanded.add(id);
        repaint(id, widgetSelector(id) + ' .day-expand', { move: false });
        if (!expanded.has(id))
          document.querySelector(widgetSelector(id))?.scrollIntoView({ block: 'nearest' });
      } else if (name === 'customize') {
        if (!canEdit()) return true;
        draft = current;
        repaint(null, '[data-action=dashboard-save]', { move: false });
      } else return false;
      return true;
    }
    if (name === 'links') return false;
    if (pending || !canEdit()) return true;
    if (name === 'cancel') {
      endEdit();
      repaint(null, '[data-action=dashboard-customize]', { move: false });
      return true;
    }
    if (name === 'save') {
      pending = true;
      const actor = profile;
      try {
        await save(current, actor);
        if (getState()?.actor.id === actor) {
          endEdit();
          repaint(null, '[data-action=dashboard-customize]', { move: false });
          toast('Вигляд збережено.');
        }
      } finally {
        pending = false;
      }
      return true;
    }
    if (name === 'undo' || name === 'redo') {
      const source = name === 'undo' ? undo : redo,
        dest = name === 'undo' ? redo : undo;
      if (source.length) {
        dest.push(current);
        draft = source.pop();
        if (!draft.widgets.find((w) => w.id === opened && w.visible)) opened = '';
        repaint(null, select);
      }
      return true;
    }
    if (name === 'template' || name === 'saved' || name === 'restore-placement') {
      if (name === 'template') amend(applyDashboardTemplate(current, data.template));
      else if (name === 'saved') amend(getState().dashboardLayout);
      else amend(restoreDashboardPlacement(current, getState().dashboardLayout?.previousPlacement));
      pane = opened = '';
      expanded.clear();
      const workspace = document.querySelector('#workspace');
      workspace.scrollTop = 0;
      repaint(null, '[data-action=dashboard-save]');
      return true;
    }
    if (['gallery', 'templates', 'buttons', 'appearance'].includes(name)) {
      pane = pane === name ? '' : name;
      opened = '';
      catalogQuery = '';
      quickQuery = '';
      quickFilter = 'all';
      repaint(null, pane === 'gallery' ? '.day-gallery-list [aria-pressed=true]' : select, {
        move: false,
      });
      return true;
    }
    if (name === 'category') {
      category = data.category;
      catalogQuery = '';
      repaint(null, select + '[aria-pressed=true]', { move: false });
      const list = document.querySelector('.day-gallery-list');
      if (list) list.scrollTop = 0;
      return true;
    }
    if (name === 'skin') {
      amend({ ...current, skin: data.skin });
      repaint(null, select + '[aria-pressed=true]', { move: false });
      return true;
    }
    if (name === 'unpin') {
      amend({ ...current, toolbar: current.toolbar.filter((v) => v !== id) });
      repaint(null, '[data-day-find=quick]', { move: false });
      return true;
    }
    if (name === 'size' && Object.hasOwn(DASHBOARD_PRESETS, data.size)) {
      size = data.size;
      repaint(null, '.day-gallery-sizes [aria-pressed=true]', { move: false });
      return true;
    }
    if (name === 'move') {
      moveRow(current, data);
      return true;
    }
    if (!available(id)) return false;
    if (name === 'preview') {
      const card = current.widgets.find((row) => row.id === id);
      preview = id;
      size =
        presets.find(([, p]) => p.span === card.span && p.height === card.height)?.[0] ||
        (card.span === 4
          ? 'wide'
          : card.id === 'next' || card.id === 'planner'
            ? 'compact'
            : 'standard');
      repaint(null, '.day-gallery-list [aria-pressed=true]', { move: false });
      return true;
    }
    if (name === 'accent') {
      updateCard(id, { accent: data.accent });
      repaint(null, widgetSelector(id) + ' .day-color[aria-pressed=true]', { move: false });
      return true;
    }
    if (name === 'options' || name === 'collapse') {
      opened = opened === id ? '' : id;
      pane = '';
      quickQuery = '';
      quickFilter = 'all';
      repaint(id, optionSelector(id), { move: false, reveal: !!opened });
      return true;
    }
    if (name === 'show' || name === 'hide') {
      const show = name === 'show';
      updateCard(id, show ? { ...DASHBOARD_PRESETS[size], visible: true } : { visible: false });
      if (opened === id && !show) opened = '';
      if (show) pane = '';
      repaint(show ? id : null, show ? null : '.day-add', { reveal: show, move: !show });
      return true;
    }
    return false;
  }

  function change(event) {
    const target = event.target,
      wrapper = target.closest('[data-day-options]'),
      current = layout();
    if (pending) return;
    if (target.hasAttribute('data-day-theme')) {
      amend({ ...current, followTheme: target.checked });
      repaint(null, '[data-day-theme]', { move: false });
      return;
    }
    if (target.hasAttribute('data-day-motion')) {
      amend({ ...current, motion: target.checked });
      repaint(null, '[data-day-motion]', { move: false });
      return;
    }
    if (target.name === 'quick-category') {
      quickFilter = target.value;
      filterOptions(target.closest('.day-surface'));
      target.closest('.day-shortcut-settings').querySelector('.day-quick-table').scrollTop = 0;
      return;
    }
    if (target.dataset.dayShortcut) {
      const id = target.dataset.dayShortcut;
      const shortcuts = current.shortcuts.map((row) =>
        row.id === id ? { ...row, visible: target.checked } : row,
      );
      const widgets = current.widgets.map((card) =>
        card.id === 'shortcuts' && target.checked ? { ...card, visible: true } : card,
      );
      amend({ ...current, shortcuts, widgets });
      repaint(null, `[data-day-shortcut="${CSS.escape(id)}"]`, { move: false });
      return;
    }
    if (target.dataset.dayPin) {
      const id = target.dataset.dayPin;
      const toolbar = current.toolbar.filter((k) => k !== id);
      if (target.checked) {
        if (toolbar.length >= DASHBOARD_TOOLBAR_LIMIT) {
          const allowed = new Set(
            buttons()
              .filter(supports)
              .map((item) => item.id),
          );
          const hidden = toolbar.findIndex((key) => !allowed.has(key));
          if (hidden !== -1) toolbar.splice(hidden, 1);
        }
        toolbar.push(id);
      }
      amend({ ...current, toolbar });
      repaint(null, `[data-day-pin="${CSS.escape(id)}"]`, { move: false });
      return;
    }
    if (
      !wrapper ||
      !['span', 'height', 'limit', 'density', 'mode', 'shape', 'tone', 'from', 'to'].includes(
        target.name,
      )
    )
      return;
    const id = wrapper.dataset.dayOptions;
    const number = ['span', 'height', 'limit', 'from', 'to'].includes(target.name),
      value = number ? Number(target.value) : target.value;
    const patch =
      target.name === 'limit'
        ? target.value === 'auto'
          ? { autoLimit: true, limit: DASHBOARD_WIDGETS[id].count }
          : { autoLimit: false, limit: value }
        : { [target.name]: value };
    if (['from', 'to'].includes(target.name)) {
      patch.from = Number(wrapper.querySelector('[name=from]').value);
      patch.to = Number(wrapper.querySelector('[name=to]').value);
    }
    updateCard(id, patch);
    repaint(null, `[data-day-options="${id}"] select[name="${target.name}"]`);
  }

  function unmount() {
    stopGestures?.();
    gridBinding?.abort();
    stopGestures = null;
    gridBinding = null;
    activeGrid = null;
  }
  function entrance(grid, surface) {
    if (entered || draft || document.hidden) return;
    entered = true;
    if (prefersLess() || surface.dataset.motion === 'false') return;
    const frames = [
      { opacity: 0, transform: 'translateY(13px)' },
      { opacity: 1, transform: 'none' },
    ];
    const viewport = grid.closest('#workspace').getBoundingClientRect();
    const visible = [...grid.children].filter((el) => el.getBoundingClientRect().top < viewport.bottom);
    visible.forEach((card, index) =>
      card.animate(frames, {
        duration: 490,
        delay: Math.min(index, 7) * 47,
        fill: 'backwards',
        easing: 'cubic-bezier(.17,.83,.25,1)',
      }),
    );
    const workspace = grid.closest('#workspace');
    workspace
      .querySelector('.dashboard-heading')
      ?.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
    if (
      surface.dataset.skin !== 'paper' &&
      !window.matchMedia('(prefers-reduced-transparency: reduce)').matches
    ) {
      workspace.animate(
        [
          { opacity: 0.07, backgroundPosition: '68% 22%' },
          { opacity: 0.31, backgroundPosition: '100% 85%' },
        ],
        { pseudoElement: '::after', duration: 1450, easing: 'cubic-bezier(.16,.75,.22,1)' },
      );
    }
    const liquid = grid.querySelector('[data-widget-type=next] .day-water');
    liquid?.animate([{ transform: 'translate3d(5%,4%,0) scale(1.13)' }, { transform: 'none' }], {
      duration: 1400,
      easing: 'cubic-bezier(.15,.75,.18,1)',
    });
  }
  function wire() {
    const grid = document.querySelector('.day-widget-grid'),
      surface = grid?.closest('.day-surface');
    if (!grid) {
      unmount();
      return;
    }
    if (grid === activeGrid) return;
    unmount();
    activeGrid = grid;
    gridBinding = mountDashboardGrid(grid);
    entrance(grid, surface);
    grid.querySelector('.day-shortcut-more')?.addEventListener('toggle', (event) => {
      if (event.target.open) expanded.add('shortcuts');
      else expanded.delete('shortcuts');
    });
    if (!draft) return;
    filterOptions(surface);
    stopGestures = bindDashboardGestures({
      surface,
      grid,
      items: gridBinding.items,
      cardById: (id) => layout().widgets.find((card) => card.id === id),
      onCommit: ({ id, target, after, changes, focus }) => {
        const current = layout();
        let widgets = changes
          ? current.widgets.map((row) => (row.id === id ? { ...row, ...changes } : row))
          : current.widgets;
        if (target) widgets = moveDashboardItem(widgets, id, target, after);
        else if (after)
          widgets = [...widgets.filter((row) => row.id !== id), widgets.find((row) => row.id === id)];
        amend({ ...current, widgets });
        if (changes?.visible) pane = '';
        repaint(id, focus, { reveal: Boolean(changes?.visible) });
      },
    });
    surface.addEventListener('change', change);
    surface.addEventListener('input', (event) => {
      const field = event.target.dataset.dayFind;
      if (field === 'quick') quickQuery = event.target.value;
      else if (field === 'catalog') catalogQuery = event.target.value;
      else return;
      filterOptions(surface);
      if (field === 'catalog') {
        const list = surface.querySelector('.day-gallery-list');
        list.scrollTop = 0;
        if (
          list.querySelector('[aria-pressed=true][hidden]') ||
          (!preview && list.querySelector('button:not([hidden])'))
        ) {
          repaint(null, '[data-day-find=catalog]', { move: false });
        }
      }
    });
  }
  function dismissPanel() {
    if (!draft || pending || (!opened && !pane)) return false;
    const focus = opened ? optionSelector(opened) : '.day-editor [data-action=dashboard-' + pane + ']';
    pane = opened = '';
    repaint(null, focus, { move: false });
    return true;
  }
  function openLinks() {
    if (!canEdit()) return;
    draft = layout();
    pane = 'buttons';
    opened = '';
    quickQuery = '';
    quickFilter = 'all';
    repaint(null, '[data-day-find=quick]', { move: false });
  }
  function planner(day) {
    return { first: weekStart || day, day: selectedDay || day };
  }
  return {
    view,
    headerActions,
    wire,
    unmount,
    handle,
    openLinks,
    dismissPanel,
    shortcutButtons,
    reset,
    editing: () => Boolean(draft),
    expanded: (id) => !draft && expanded.has(id),
    planner,
    gapDay: (day) => gapSelected || day,
  };
}
