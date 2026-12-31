import { initialDayScope, normalizeDayScope, scopedDayLayout } from './dashboard-scope.mjs';

// These preferences belong to the local profile and are never part of shared records.
export const DASHBOARD_WIDGETS = {
  focus: {
    title: 'Потребує уваги',
    modes: [
      ['urgent', 'Строки й найближчі події'],
      ['overdue', 'Лише прострочені'],
    ],
    count: 5,
    width: 2,
  },
  hearings: {
    title: 'Засідання моєї команди',
    module: 'hearings',
    modes: [
      ['next', 'Сьогодні й найближчі'],
      ['today', 'Лише сьогодні'],
      ['own', 'Лише мої'],
    ],
    count: 5,
    width: 1,
  },
  tasks: {
    title: 'Мої завдання і строки',
    module: 'tasks',
    modes: [
      ['all', 'Усі невиконані'],
      ['today', 'Строк сьогодні'],
      ['priority', 'Високі й термінові'],
    ],
    count: 5,
    width: 1,
  },
  matters: {
    title: 'Мої справи',
    module: 'matters',
    modes: [
      ['attention', 'Спочатку потребують уваги'],
      ['favorites', 'Лише обрані'],
      ['recent', 'Нещодавно змінені'],
    ],
    count: 6,
    width: 1,
  },
  office: {
    title: 'Офіс сьогодні',
    module: 'meetings',
    modes: [
      ['all', 'Усі зустрічі'],
      ['mine', 'Лише мої'],
      ['upcoming', 'Майбутні й поточні'],
    ],
    count: 5,
    width: 1,
  },
  timeline: {
    title: 'Хід дня',
    modes: [
      ['all', 'Усі події дня'],
      ['next', 'Майбутні події'],
    ],
    count: 7,
    width: 2,
  },
  shortcuts: { title: 'Швидкі кнопки', count: 8, width: 2 },
  summary: { title: 'Показники дня', count: 4, width: 2 },
  week: {
    title: 'Наступні 7 днів',
    modes: [
      ['all', 'Засідання й зустрічі'],
      ['hearings', 'Лише засідання'],
      ['meetings', 'Лише зустрічі'],
    ],
    count: 6,
    width: 2,
  },
  deadlines: {
    title: 'Контроль строків',
    module: 'tasks',
    modes: [
      ['upcoming', 'Найближчі строки'],
      ['overdue', 'Прострочені'],
    ],
    count: 5,
    width: 1,
  },
  pinned: {
    title: 'Обрані справи',
    module: 'matters',
    modes: [
      ['all', 'Усі обрані'],
      ['active', 'Лише активні'],
    ],
    count: 5,
    width: 1,
  },
  recent: {
    title: 'Нещодавно змінені справи',
    module: 'matters',
    modes: [
      ['week', 'За 7 днів'],
      ['month', 'За 30 днів'],
    ],
    count: 5,
    width: 1,
  },
  next: {
    title: 'Найближча подія',
    modes: [
      ['team', 'Засідання команди й мої зустрічі'],
      ['mine', 'Лише мої події'],
      ['hearings', 'Засідання команди'],
      ['meetings', 'Мої зустрічі'],
    ],
    count: 1,
    width: 1,
    fixed: true,
  },
  planner: {
    title: 'План на тиждень',
    modes: [
      ['team', 'Засідання команди, мої зустрічі й строки'],
      ['mine', 'Мої події й строки'],
      ['meetings', 'Мої зустрічі'],
      ['hearings', 'Засідання команди'],
      ['tasks', 'Мої строки'],
    ],
    count: 5,
    width: 1,
  },
  progress: {
    title: 'Виконання завдань',
    module: 'tasks',
    modes: [
      ['today', 'Строк сьогодні'],
      ['week', 'Строк у найближчі 7 днів'],
      ['all', 'Усі мої завдання'],
    ],
    count: 1,
    width: 1,
    fixed: true,
  },
  gaps: {
    title: 'Вільний час',
    module: 'meetings',
    modes: [
      ['half', 'Від 30 хвилин'],
      ['hour', 'Від 1 години'],
      ['long', 'Від 2 годин'],
    ],
    count: 4,
    width: 1,
  },
  clashes: {
    title: 'Збіги в розкладі',
    modes: [
      ['week', 'На 7 днів'],
      ['month', 'На 30 днів'],
      ['today', 'Сьогодні'],
    ],
    count: 4,
    width: 1,
  },
  prep: {
    title: 'Підготовка до засідань',
    module: 'hearings',
    modes: [
      ['week', 'На 7 днів'],
      ['tomorrow', 'Сьогодні й завтра'],
      ['month', 'На 30 днів'],
    ],
    count: 4,
    width: 1,
  },
  notes: {
    title: 'Мої нотатки',
    module: 'notes',
    modes: [
      ['recent', 'Останні зміни'],
      ['pinned', 'Закріплені'],
      ['mine', 'Створені мною'],
    ],
    count: 4,
    width: 1,
  },
  unattended: {
    title: 'Справи без плану',
    module: 'matters',
    modes: [
      ['all', 'Усі справи моєї команди'],
      ['own', 'Я відповідальний'],
    ],
    count: 4,
    width: 1,
  },
};

export const DASHBOARD_ACCENTS = {
  auto: 'Типовий',
  blue: 'Синій',
  teal: 'Бірюзовий',
  violet: 'Фіолетовий',
  amber: 'Бурштиновий',
  rose: 'Вишневий',
  slate: 'Графітовий',
};

export const DASHBOARD_SHORTCUTS = [
  ...[
    ['advocate', 'Кабінет адвоката', 'clients'],
    ['court', 'Електронний суд', 'building'],
    ['caseStatus', 'Стан розгляду справ', 'search'],
    ['sign', 'Підписати документ', 'edit'],
  ].map(([id, label, glyph]) => ({ id, label, glyph, action: 'open-service', group: 'Сервіси' })),
  ...[
    ['task', 'Завдання', 'tasks', 'tasks'],
    ['meeting', 'Зустріч', 'office', 'meetings'],
    ['hearing', 'Засідання', 'calendar', 'hearings'],
    ['matter', 'Справа', 'matters', 'matters'],
    ['client', 'Клієнт', 'clients', 'clients'],
    ['note', 'Нотатка', 'document', 'notes'],
    ['contact', 'Контакт', 'clients', 'contacts'],
  ].map(([name, label, glyph, module]) => ({
    id: 'create.' + name,
    label,
    action: 'new-' + name,
    glyph,
    module,
    hidden: true,
    group: 'Створити',
  })),
  ...[
    ['hearings', 'Календар засідань', 'calendar'],
    ['meetings', 'Бронювання офісу', 'office'],
    ['tasks', 'Мої завдання', 'tasks'],
    ['matters', 'Усі справи', 'matters'],
    ['notes', 'Нотатки', 'document'],
    ['clients', 'Клієнти', 'clients'],
    ['contacts', 'Контакти', 'clients'],
    ['pulse', 'Пульс', 'board'],
    ['enforcements', 'Виконавчі провадження', 'enforcement'],
  ].map(([module, label, glyph]) => ({
    id: 'go.' + module,
    label,
    glyph,
    module,
    group: 'Розділи',
    hidden: true,
    action:
      module === 'matters'
        ? 'dashboard-matters-all'
        : module === 'tasks'
          ? 'dashboard-tasks-all'
          : 'nav',
  })),
  ...[
    ['reminders', 'Мої нагадування', 'dashboard-reminders', 'bell'],
    ['links', 'Мої посилання', 'dashboard-links', 'external'],
  ].map(([name, label, action, glyph]) => ({
    id: 'settings.' + name,
    label,
    action,
    glyph,
    group: 'Інструменти',
    hidden: true,
  })),
];

const defaultToolbar = ['create.task', 'create.meeting', 'create.hearing'];
export const DASHBOARD_TOOLBAR_LIMIT = 4;

export function supportsDashboardShortcut(item, state) {
  if (!item || (item.module && !state.permissions.modules.includes(item.module))) return false;
  if (item.action === 'new-matter' || item.action === 'new-client')
    return ['leader', 'lawyer'].includes(state.actor.role);
  return true;
}

const order = [
  'summary',
  'hearings',
  'tasks',
  'matters',
  'office',
  'shortcuts',
  'focus',
  'timeline',
  'week',
  'deadlines',
  'pinned',
  'recent',
  'next',
  'planner',
  'progress',
  'gaps',
  'clashes',
  'prep',
  'notes',
  'unattended',
];
const legacyOrder = order.slice(0, 8);
const defaultHidden = new Set(order.slice(6));
const densityOptions = new Set(['standard', 'compact', 'relaxed']);
const integer = (value, fallback, min, max) =>
  Number.isInteger(value) ? Math.max(min, Math.min(max, value)) : fallback;

export const DASHBOARD_GRID = {
  columns: 4,
  gap: 12,
  row: 4,
  heightStep: 12,
  minHeight: 96,
  maxHeight: 720,
};
export const DASHBOARD_WIDGET_SIZES = {
  compact: { label: 'Компактний', span: 2, height: 168, density: 'compact' },
  standard: { label: 'Звичайний', span: 2, height: 264, density: 'standard' },
  wide: { label: 'Широкий', span: 4, height: 264, density: 'standard' },
};

// Thirds use twelve tracks only when needed. Existing quarter-based layouts
// and saved drag sizes remain unchanged.
export const DASHBOARD_WIDTHS = [
  [1, '¼'],
  [4 / 3, '⅓'],
  [2, '½'],
  [8 / 3, '⅔'],
  [3, '¾'],
  [4, 'Вся'],
];
export const DASHBOARD_PRESETS = {
  small: { label: 'Малий', span: 1, height: 192, density: 'compact' },
  third: { label: 'Третина', span: 4 / 3, height: 264, density: 'standard' },
  ...DASHBOARD_WIDGET_SIZES,
  tall: { label: 'Високий', span: 2, height: 396, density: 'standard' },
  landscape: { label: 'Панорама', span: 8 / 3, height: 264, density: 'standard' },
  auto: { label: 'За вмістом', span: 2, height: 0, density: 'standard' },
};
export const DASHBOARD_TEMPLATES = {
  day: {
    title: 'Робочий день',
    description: 'Найближча подія, план тижня та поточна робота',
    rows: [
      ['summary', 4],
      ['next', 2, 204],
      ['planner', 2, 204],
      ['hearings', 2],
      ['tasks', 2],
      ['matters', 2],
      ['office', 2],
      ['shortcuts', 4],
    ],
  },
  court: {
    title: 'У суді',
    description: 'Підготовка до засідань і розклад команди',
    rows: [
      ['next', 8 / 3, 216],
      ['clashes', 4 / 3, 216],
      ['prep', 2],
      ['hearings', 2],
      ['week', 2],
      ['deadlines', 2],
      ['shortcuts', 4],
    ],
  },
  work: {
    title: 'Справи та строки',
    description: 'Контроль строків, завдань і справ без плану',
    rows: [
      ['summary', 4],
      ['tasks', 8 / 3, 288],
      ['progress', 4 / 3, 288],
      ['deadlines', 2],
      ['unattended', 2],
      ['pinned', 2],
      ['notes', 2],
      ['shortcuts', 4],
    ],
  },
  light: {
    title: 'Мінімум',
    description: 'Лише події, завдання й обрані кнопки',
    rows: [
      ['next', 2, 204],
      ['planner', 2, 204],
      ['tasks', 2],
      ['timeline', 2],
      ['shortcuts', 4],
    ],
  },
};

export function applyDashboardTemplate(layout, name) {
  if (!Object.hasOwn(DASHBOARD_TEMPLATES, name)) return layout;
  const current = new Map(layout.widgets.map((card) => [card.id, card]));
  const visible = DASHBOARD_TEMPLATES[name].rows.flatMap(([id, span, height = 0]) => {
    const card = current.get(id);
    if (!card) return [];
    current.delete(id);
    return [{ ...card, visible: true, span, height, width: span === 4 ? 2 : 1 }];
  });
  return {
    ...layout,
    widgets: [...visible, ...Array.from(current.values(), (card) => ({ ...card, visible: false }))],
  };
}

export function dashboardShortcuts(links = []) {
  return [
    ...DASHBOARD_SHORTCUTS,
    ...links
      .filter((link) => typeof link.id === 'string')
      .map((link) => ({
        id: 'link.' + link.id,
        label: link.label,
        action: 'open-personal-link',
        glyph: 'external',
        group: 'Власні посилання',
        linkId: link.id,
      })),
  ];
}

function widgetSettings(id, row) {
  const spec = DASHBOARD_WIDGETS[id],
    mode = spec.modes?.some(([value]) => value === row?.mode) ? row.mode : spec.modes?.[0][0];
  const width = integer(row?.width, spec.width, 1, 2);
  const span = DASHBOARD_WIDTHS.some(([n]) => row?.span === n)
    ? row.span
    : integer(row?.span, width * 2, 1, DASHBOARD_GRID.columns);
  return {
    id,
    visible: typeof row?.visible === 'boolean' ? row.visible : !defaultHidden.has(id),
    width: span === DASHBOARD_GRID.columns ? 2 : 1,
    span,
    height: row?.height ? integer(row.height, 0, DASHBOARD_GRID.minHeight, DASHBOARD_GRID.maxHeight) : 0,
    limit: integer(row?.limit, spec.count, 1, 20),
    autoLimit:
      row?.autoLimit !== false &&
      (row?.autoLimit === true || !Number.isInteger(row?.limit) || row.limit === spec.count),
    density: densityOptions.has(row?.density) ? row.density : 'standard',
    ...(mode ? { mode } : {}),
    ...(row?.accent !== 'auto' &&
    typeof row?.accent === 'string' &&
    Object.hasOwn(DASHBOARD_ACCENTS, row.accent)
      ? { accent: row.accent }
      : {}),
    ...(['tinted', 'plain'].includes(row?.tone) ? { tone: row.tone } : {}),
    ...(id === 'shortcuts' && ['tiles', 'icons'].includes(row?.shape) ? { shape: row.shape } : {}),
    ...(id === 'gaps' &&
    Number.isInteger(row?.from) &&
    Number.isInteger(row?.to) &&
    row.from >= 6 &&
    row.to <= 23 &&
    row.from < row.to
      ? { from: row.from, to: row.to }
      : {}),
  };
}

export function dashboardWidgetLimit(card) {
  if (
    !card.autoLimit ||
    !card.height ||
    DASHBOARD_WIDGETS[card.id]?.fixed ||
    card.id === 'summary' ||
    card.id === 'shortcuts'
  )
    return card.limit;
  const rowHeight = card.density === 'compact' ? 42 : card.density === 'relaxed' ? 80 : 62;
  return Math.min(20, Math.max(2, Math.floor((card.height - 84) / rowHeight)));
}

export function normalizeDashboardLayout(input, links = []) {
  const cards = new Map(
    Array.isArray(input?.widgets)
      ? input.widgets
          .slice(0, order.length)
          .filter((row) => row && order.includes(row.id))
          .map((row) => [row.id, row])
      : [],
  );
  const shortcutOptions = dashboardShortcuts(links),
    available = new Map(shortcutOptions.map((row) => [row.id, row]));
  const shortcutRows = new Map(
    Array.isArray(input?.shortcuts)
      ? input.shortcuts
          .slice(0, available.size)
          .filter((row) => row && available.has(row.id))
          .map((row) => [row.id, row])
      : [],
  );
  return {
    ...(input?.scope ? { scope: normalizeDayScope(input.scope) } : {}),
    followTheme: input?.followTheme !== false,
    skin: ['water', 'iris', 'tide', 'paper'].includes(input?.skin) ? input.skin : 'water',
    motion: input?.motion !== false,
    toolbar: [...new Set(Array.isArray(input?.toolbar) ? input.toolbar : defaultToolbar)]
      .filter((id) => available.has(id))
      .slice(0, DASHBOARD_TOOLBAR_LIMIT),
    widgets: [...new Set([...cards.keys(), ...order])].map((id) => widgetSettings(id, cards.get(id))),
    shortcuts: [...new Set([...shortcutRows.keys(), ...available.keys()])].map((id) => ({
      id,
      visible:
        typeof shortcutRows.get(id)?.visible === 'boolean'
          ? shortcutRows.get(id).visible
          : !available.get(id).hidden,
    })),
  };
}

export function dashboardLayoutFor(state, actorId, links, view) {
  const stored = Object.hasOwn(state?.dashboardLayouts || {}, actorId)
    ? state.dashboardLayouts[actorId]
    : null;
  const layout = normalizeDashboardLayout(stored, links);
  const current = stored ? layout : applyDashboardTemplate(layout, 'day');
  const result = {
    ...current,
    scope: current.scope || initialDayScope(state, actorId),
    previousPlacement: placement(stored?.previousPlacement ?? current.widgets),
  };
  return view ? scopedDayLayout(result, view) : result;
}

export function withDashboardLayout(state, actorId, input, links) {
  if (typeof actorId !== 'string' || !actorId) throw new Error('Потрібен активний профіль.');
  const prior = dashboardLayoutFor(state, actorId, links);
  const previousPlacement = prior.previousPlacement;
  return {
    ...state,
    dashboardLayouts: {
      ...state.dashboardLayouts,
      [actorId]: { scope: prior.scope, ...normalizeDashboardLayout(input, links), previousPlacement },
    },
  };
}

function placement(rows) {
  const normalized = normalizeDashboardLayout({ widgets: rows }).widgets;
  const known = new Set(Array.isArray(rows) ? rows.map((row) => row?.id) : []);
  return normalized
    .filter(
      (row) =>
        legacyOrder.includes(row.id) || (['next', 'planner'].includes(row.id) && known.has(row.id)),
    )
    .map(({ id, visible, span, height }) => ({ id, visible, span, height }));
}

export function restoreDashboardPlacement(layout, reference) {
  const prior = placement(reference),
    current = new Map(layout.widgets.map((row) => [row.id, row]));
  const widgets = prior.map((saved) => ({
    ...current.get(saved.id),
    ...saved,
    width: saved.span === DASHBOARD_GRID.columns ? 2 : 1,
  }));
  return {
    ...layout,
    widgets: [
      ...widgets,
      ...layout.widgets.filter((row) => !prior.some((saved) => saved.id === row.id)),
    ],
  };
}

export function dashboardSpan(span, columns) {
  return Math.min(columns, Math.max(1, Math.ceil((span * columns) / DASHBOARD_GRID.columns)));
}

export function dashboardGridSlots(widgets, columns, width) {
  const { gap, row } = DASHBOARD_GRID,
    columnWidth = (width - (columns - 1) * gap) / columns;
  const heightByColumn = Array(columns).fill(0);
  return widgets.map((widget) => {
    const span = dashboardSpan(widget.span, columns);
    let column = 0,
      top = Infinity;
    for (let index = 0; index <= columns - span; index++) {
      const y = Math.max(...heightByColumn.slice(index, index + span));
      if (y < top) {
        column = index;
        top = y;
      }
    }
    const height = Math.max(1, widget.height);
    const rows = Math.ceil((height + gap) / row);
    for (let index = column; index < column + span; index++) heightByColumn[index] = top + rows;
    return {
      id: widget.id,
      column,
      span,
      row: top,
      rows,
      left: column * (columnWidth + gap),
      top: top * row,
      width: span * columnWidth + (span - 1) * gap,
      height,
    };
  });
}

export function moveDashboardItem(rows, id, target, after = false) {
  const current = rows.find((row) => row.id === id);
  if (!current || id === target) return rows;
  const next = rows.filter((row) => row.id !== id),
    index = next.findIndex((row) => row.id === target);
  if (index < 0) return rows;
  next.splice(index + Number(after), 0, current);
  return next;
}
