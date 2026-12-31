import { mountSchedule } from './schedule.mjs';
import { request, signOut } from './client.mjs';
import { taskWorkspace, workFilters, inTaskFilter, workAppearance } from './workspaces.mjs';
import { createCourtDesk, searchCourts, hearingLink } from './court-desk.mjs';
import { createPulseUI } from './pulse.mjs';
import { createRoseGlasses } from './rose-glasses.mjs';
import { createCalculationsUI } from './calculations.mjs';
import { favoritesFirst } from '../src/matter-favorites.mjs';
import { tasksForScope } from '../src/task-scope.mjs';
import { matterTeamLawyers, mattersForTeamLawyer } from '../src/matter-team-filter.mjs';
import { createLexUI } from './lex.mjs';
import { PRODUCT_NAME, PRODUCT_DESCRIPTOR } from '../src/brand.mjs';
import { phoneValues, formatPhoneList, phoneSearchMatches } from '../src/phone-format.mjs';

import { createMatterFinance } from './matter-finance.mjs';
import { compareTasks, taskIsOverdue } from '../src/task-deadline.mjs';
import { CRIMINAL_STAGES } from '../src/core.mjs';
import { officialPaymentRate } from './official-rate.mjs';
import { createEnforcementUI } from './enforcement.mjs';
import { wireEventDateDefaults, observeDateInputs } from './event-date-defaults.mjs';
import { createMatterNotes } from './matter-notes.mjs';
import { createNotesModule } from './notes.mjs';
import { REPORT_SECTIONS } from '../src/reports.mjs';
import { hearingMatterPicker, wireHearingMatterPicker } from './hearing-matter-picker.mjs';
import { createNotificationCenter } from './notifications.mjs';
import { prioritizeDashboardMatters } from '../src/dashboard-matters.mjs';
import { createDashboardLayoutUI } from './dashboard-layout.mjs';
import { dateKey as dashboardDay } from '../src/kyiv-calendar.mjs';
import { dashboardCards, dashboardBooking } from './dashboard-widgets.mjs';
import { openDayScope } from './dashboard-scope.mjs';
import { clientCreatedYear, clientCreationYears } from '../src/client-year-filter.mjs';
import { createRoadmapUI, stageOptionsHTML } from './matter-roadmap.mjs';
import {
  daySegments,
  positionDay,
  HOUR_HEIGHT,
  MIN_EVENT_HEIGHT,
  visibleDaySegments,
  calendarDayRange,
  outsideDaySegments,
} from '../src/calendar-layout.mjs';
import {
  ZONE as KYIV_ZONE,
  dateKey as kyivDay,
  clock as kyivClock,
  kyivDateTime,
  calendarEventInstant,
  calendarInputTimestamp,
  kyivTimestamp,
  shiftDate,
} from '../src/kyiv-calendar.mjs';
import { STATES, TASK_PRIORITIES, contractLabel } from '../src/core.mjs';
import { MODULES } from '../src/access.mjs';
import { amountInWords } from '../src/amount-words.mjs';
import { hoursLabel, roundMoney, allocateServiceHours } from '../src/billing-math.mjs';
const $ = (s, root = document) => root.querySelector(s);
const esc = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const iconPaths = {
  enforcement:
    'M9 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h8 M9 3v5h5L9 3 M8 12h3 M8 16h2 M13 14l5-5 3 3-5 5z M16 12l5 5 M14 21h7',
  star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z',
  market:
    'M3 8h18l-2-5H5z M4 8v13h16V8 M9 21v-7h6v7 M2 8v3a2 2 0 0 0 4 0a2 2 0 0 0 4 0a2 2 0 0 0 4 0a2 2 0 0 0 4 0a2 2 0 0 0 4 0V8',
  record: 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3 M8 22h8',
  play: 'M7 3l14 9-14 9z',
  copy: 'M8 3h13v14H8z M3 8v13h13',
  filter: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
  external: 'M14 3h7v7 M21 3L10 14 M10 3H3v18h18v-7',
  message: 'M4 3h16v14H9l-5 4z M8 7h8 M8 11h6',
  home: 'M3 10l9-7 9 7v10H3z M9 20v-7h6v7',
  clients:
    'M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2 M8.5 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M20 8a3 3 0 0 1 0 6 M23 21v-2a4 4 0 0 0-3-3.87',
  matters: 'M3 7h18v14H3z M8 7V3h8v4 M3 12h18 M10 12v3h4v-3',
  calendar: 'M3 5h18v16H3z M7 2v6 M17 2v6 M3 10h18',
  tasks: 'M9 6h12 M9 12h12 M9 18h12 M2 5l2 2 3-4 M2 11l2 2 3-4 M2 17l2 2 3-4',
  office: 'M3 21V3h14v18 M8 7h3 M8 11h3 M8 15h3 M17 9h4v12 M1 21h22',
  document: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h8',
  clock: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18 M12 7v5l4 2',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2z M9 7h6 M9 11h6 M9 15h4',
  settings:
    'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M10 2h4l1 3 3 1 3-1 2 3-2 3v3l2 3-2 3-3-1-3 1-1 3h-4l-1-3-3-1-3 1-2-3 2-3v-3L1 8l2-3 3 1 3-1z',
  search: 'M10 3a7 7 0 1 0 0 14a7 7 0 0 0 0-14 M15 15l6 6',
  plus: 'M12 5v14 M5 12h14',
  chevron: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  close: 'M5 5l14 14 M19 5L5 19',
  edit: 'M14 4l6 6 M4 20l4-1L21 6l-4-4L4 15z',
  trash: 'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  lock: 'M5 10h14v11H5z M8 10V6a4 4 0 0 1 8 0v4',
  folder: 'M3 5h7l2 3h9v13H3z',
  check: 'M4 12l5 5 11-11',
  bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4',
  arrow: 'M15 5l-7 7 7 7',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 17v4h16v-4',
  board: 'M3 3h5v18H3z M10 3h5v13h-5z M17 3h5v17h-5z',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3 6h1 M3 12h1 M3 18h1',
  restore: 'M3 10a9 9 0 1 1 1 8 M3 3v7h7 M12 7v5l4 2',
  help: 'M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18 M9 9a3 3 0 0 1 6 0c0 2-3 2-3 5 M12 17h.01',
  building: 'M3 21h18 M5 21V5l7-3 7 3v16 M9 7h1 M14 7h1 M9 11h1 M14 11h1 M10 21v-6h4v6',
  money: 'M3 5h18v14H3z M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M6 9h.01 M18 15h.01',
  'arrow-right': 'M4 12h16 M14 6l6 6-6 6',
  maximize: 'M8 3H3v5 M16 3h5v5 M21 16v5h-5 M8 21H3v-5',
  expand: 'M4 7h16 M4 12h16 M4 17h16',
};
const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[name] || iconPaths.document}"/></svg>`;
const button = (label, action, attrs = '', style = '') =>
  `<button type="button" class="btn ${style}" data-action="${action}" ${attrs}>${label}</button>`;
const ib = (name, action, attrs = '', label = '') =>
  `<button type="button" class="icon-btn" data-action="${action}" ${attrs} title="${esc(label)}" aria-label="${esc(label)}">${icon(name)}</button>`;
const dashboardUI = createDashboardLayoutUI({
  getState: () => S,
  button,
  icon,
  esc,
  refresh: () => refreshWorkspace(),
  toast,
  save: async (layout, actor) => {
    const saved = await api('saveDashboardLayout', layout);
    if (S?.actor.id === actor) S.dashboardLayout = saved;
  },
});
const roseGlasses = createRoseGlasses();
let calendarEventId = null,
  calendarInspectorOpen = false,
  calendarAdvocate = 'all',
  calendarProfileId = null,
  calendarRoom = 'all',
  calendarScroll = 3 * HOUR_HEIGHT,
  calendarScrollStartMinute = 300;
let S = null,
  route = 'dashboard',
  selected = null,
  detailTab = 'overview',
  tab = 'all',
  query = '',
  areaFilter = '',
  calendarMode = 'month',
  calendarDay = kyivDay(),
  settingsTab = 'profile',
  sortKey = '',
  sortAsc = true,
  pageNumber = 0,
  menuOpen = false,
  modalDirty = false,
  modalConfig = null,
  navExpanded = true;
const completedTaskSelection = new Set();
const LIST_PAGE_SIZE = 25;
const navigationStack = [],
  sectionViews = new Map();
const resumableSections = new Set(['matters', 'clients', 'tasks', 'bills', 'contacts', 'enforcements']);
function defaultListPreferences() {
  return {
    clients: { order: 'newest', kind: '', year: '', scope: 'all', open: false },
    matters: {
      lawyer: '',
      order: 'newest',
      year: '',
      stage: '',
      responsible: '',
      client: '',
      open: false,
    },
  };
}
const listPreferences = defaultListPreferences();
let backgroundEditor = null,
  modalReturnFocus = null,
  boardExpandedStages = false,
  taskScope = 'mine',
  taskWindow = '';
const today = () => kyivDay();
const civilDate = (day) => new Date(day + 'T12:00:00Z');
function calendarDateLabel(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value) return '—';
  const day = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return (day ? civilDate(value) : new Date(calendarEventInstant(value))).toLocaleDateString('uk-UA', {
    ...options,
    timeZone: day ? 'UTC' : KYIV_ZONE,
  });
}
const calendarTime = (value) => {
  const instant = calendarEventInstant(value);
  return Number.isFinite(instant) ? kyivClock(instant) : '—';
};
const calendarWallTime = (value) => {
  const instant = calendarEventInstant(value);
  return Number.isFinite(instant)
    ? kyivDateTime(instant)
    : typeof value === 'string'
      ? value.slice(0, 16)
      : '';
};
const dateLabel = (v) =>
  v
    ? new Date(v.length === 10 ? v + 'T12:00:00' : v).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—';
const money = (n, c = 'UAH') =>
  n === null || n === undefined
    ? '—'
    : Number(n).toLocaleString('uk-UA', { style: 'currency', currency: c, maximumFractionDigits: 2 });
const userName = (id) =>
  id === 'unassigned' ? 'Адвоката не визначено' : S.users.find((x) => x.id === id)?.name || '—';
const roleLabel = (r) =>
  ({
    leader: 'Керівник · адвокат',
    lawyer: 'Юрист',
    reception: 'Адміністратор рецепції',
    trainee: 'Стажер',
  })[r] || r;
const matter = (id) => S.matters.find((x) => x.id === id);
const client = (id) => S.clients.find((x) => x.id === id);
const activeLawyers = () => S.users.filter((x) => x.active && x.role !== 'reception');
const financeMatters = () => S.matters.filter((x) => x.canFinance);
const matterWrite = (m, key) => moduleAllowed(key) && m?.canWrite !== false;
const isLeader = () => S.permissions?.canConfigure === true;
const moduleAllowed = (key) => key === 'market' || S.permissions?.modules.includes(key);
const settingsAllowed = () => true;
const badge = (text, type = '') => `<span class="badge ${type}">${esc(text)}</span>`;
const matterBadge = (m) =>
  badge(m.status, m.status === 'Відкрита' ? 'green' : m.status === 'Закрита' ? '' : 'amber');
const empty = (title, text, action = '', label = 'Додати запис', image = 'document') =>
  `<div class="empty">${icon(image)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${action ? button(icon('plus') + esc(label), action, '', 'primary') : ''}</div>`;
const head = (title, subtitle, actions = '', className = '') =>
  `<div class="page-head ${esc(className)}"><div><h1>${esc(title)}</h1>${subtitle ? `<div class="subtitle">${esc(subtitle)}</div>` : ''}</div><div class="actions">${actions}</div></div>`;
function toast(text, error = false) {
  $('#toast').className = 'toast' + (error ? ' error' : '');
  $('#toast').textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => {
    $('#toast').className = '';
    $('#toast').textContent = '';
  }, 5000);
}
const api = (name, payload) => request(name, payload, S);
async function command(payload) {
  const actor = S.actor.id;
  const r = await api('command', payload);
  if (S?.actor.id === actor) S = r.snapshot;
  else S = (await api('boot')).snapshot;
  lexUI.update();
  if (r.backupWarning) toast(r.backupWarning, true);
  return r.result;
}
function navigationState(sourceElement = null) {
  const schedule = ['hearings', 'meetings'].includes(route);
  return {
    actor: S.actor.id,
    route,
    selected,
    detailTab,
    tab,
    query,
    areaFilter: structuredClone(areaFilter),
    pageNumber,
    sortKey,
    sortAsc,
    taskScope,
    taskWindow,
    boardExpandedStages,
    settingsTab,
    listPreference: listPreferences[route] ? structuredClone(listPreferences[route]) : null,
    calendar: schedule
      ? {
          calendarMode,
          calendarDay,
          calendarEventId,
          calendarInspectorOpen,
          calendarScroll,
          calendarScrollStartMinute,
        }
      : null,
    context: captureViewContext('', sourceElement),
  };
}
function restoreNavigation(state) {
  ({ route, selected, detailTab, tab, query, areaFilter, pageNumber, sortKey, sortAsc } = state);
  if (route === 'matters') boardExpandedStages = state.boardExpandedStages;
  if (route === 'tasks') {
    taskScope = state.taskScope;
    taskWindow = state.taskWindow || '';
  }
  if (route === 'settings') settingsTab = state.settingsTab;
  if (state.listPreference && listPreferences[route])
    Object.assign(listPreferences[route], structuredClone(state.listPreference));
  if (state.calendar) {
    ({
      calendarMode,
      calendarDay,
      calendarEventId,
      calendarInspectorOpen,
      calendarScroll,
      calendarScrollStartMinute,
    } = state.calendar);
    calendarProfileId = null;
  }
}
function enterSection(next, id, resetList) {
  route = next;
  selected = id;
  detailTab = 'overview';
  tab = next === 'tasks' ? 'open' : next === 'matters' ? 'Відкрита' : 'all';
  query = '';
  areaFilter = '';
  pageNumber = 0;
  sortKey = '';
  sortAsc = true;
  if (next === 'tasks') taskWindow = '';
  if (!resetList) return;
  if (listPreferences[next]) listPreferences[next] = defaultListPreferences()[next];
  if (next === 'tasks') taskScope = 'mine';
  if (next === 'matters') boardExpandedStages = false;
  if (next === 'bills') calculationsUI.reset();
  sectionViews.delete(next);
}
async function go(next, id = null, options = {}) {
  const actor = S?.actor.id;
  if (!actor || !matterFinance.beforeNavigate()) return;
  if (!(await matterNotes.flush())) {
    toast('Нотатки справи ще не збережено. Перевірте повідомлення в нотатках.', true);
    return;
  }
  if (backgroundEditor && !closeModal()) return;
  if (modalConfig?.fullPage && !closeModal()) return;
  await notes.flush();
  if (S) {
    const latest = await api('boot');
    if (latest.snapshot?.actor.id !== actor || S?.actor.id !== actor) return;
    S = latest.snapshot;
  }
  if (S?.actor.id !== actor) return;
  const changing = route !== next || selected !== id;
  if (changing) {
    const previous = navigationState(options.sourceElement);
    if (!selected && resumableSections.has(route)) sectionViews.set(route, previous);
    navigationStack.push(previous);
    if (navigationStack.length > 40) navigationStack.shift();
  }
  const resumed = changing && !id && options.resumeList && !options.resetList && sectionViews.get(next);
  if (['hearings', 'meetings'].includes(next) && !options.calendarEvent) calendarProfileId = null;
  if (['hearings', 'meetings'].includes(next) && route !== next && !options.preserveCalendarMode)
    calendarMode = 'month';
  if (resumed?.actor === actor) restoreNavigation(resumed);
  else if (changing || !options.resumeList || options.resetList)
    enterSection(next, id, options.resetList);
  for (const prefs of Object.values(listPreferences)) prefs.open = false;
  completedTaskSelection.clear();
  menuOpen = false;
  if (options.calendarEvent && !selectCalendarNotification(options.calendarEvent))
    toast('Подія більше не доступна.', true);
  const task =
    next === 'tasks' && options.taskId
      ? S.tasks.find((row) => row.id === options.taskId && row.assigneeId === actor)
      : null;
  if (task) {
    tab = task.status === 'Виконано' ? 'done' : 'open';
    const index = sorted(taskListRows()).findIndex((row) => row.id === task.id);
    if (index >= 0) pageNumber = Math.floor(index / LIST_PAGE_SIZE);
  } else if (options.taskId) toast('Завдання більше не доступне.', true);
  render();
  if (resumed?.actor === actor) {
    restoreViewContext({ ...resumed.context, active: null }, { whole: true, search: false });
    options.sourceElement &&
      $(controlLocator(options.sourceElement) || '.nav [data-route].active')?.focus({
        preventScroll: true,
      });
  }
  if (options.calendarEvent && calendarEventId === options.calendarEvent)
    $('#calendar-details .inspector-event-title')?.focus({ preventScroll: true });
  if (task) {
    const row = $(`#workspace .task-check[data-task="${CSS.escape(task.id)}"]`)?.closest('tr');
    if (row) {
      row.classList.add('task-notification-target');
      row.tabIndex = -1;
      row.scrollIntoView({ block: 'center' });
      row.focus({ preventScroll: true });
    }
  }
}
async function backToSource() {
  if (!matterFinance.beforeNavigate()) return;
  if (!(await matterNotes.flush())) {
    toast('Нотатки справи ще не збережено.', true);
    return;
  }
  if (!S) return;
  let previous;
  while (navigationStack.length) {
    const entry = navigationStack.pop();
    if (entry.actor !== S.actor.id || !(entry.route === 'settings' || moduleAllowed(entry.route)))
      continue;
    if (entry.selected && !S[entry.route]?.some((record) => record.id === entry.selected)) continue;
    previous = entry;
    break;
  }
  if (!previous) {
    await go(route, null, { resumeList: true });
    return;
  }
  restoreNavigation(previous);
  for (const prefs of Object.values(listPreferences)) prefs.open = false;
  completedTaskSelection.clear();
  menuOpen = false;
  render();
  restoreViewContext(previous.context, { whole: true });
}

const courtsUI = createCourtDesk({
  state: () => S,
  esc,
  button,
  ib,
  icon,
  showModal,
  closeModal,
  openEditor,
  inputField,
  selectField,
  textareaField,
  toast,
});
const pulseUI = createPulseUI({
  state: () => S,
  esc,
  icon,
  button,
  money,
  dateLabel,
  head,
  go,
  openCaseFinance: async (id) => {
    await go('matters', id);
    detailTab = 'finance';
    refreshWorkspace();
  },
});
const calculationsUI = createCalculationsUI({
  state: () => S,
  esc,
  icon,
  button,
  money,
  dateLabel,
  today,
  searchToolbar,
  query: () => query,
  refresh: () => refreshWorkspace(),
  command,
  showModal,
  closeModal,
  dialogError,
  inputField,
  selectField,
  textareaField,
  openEditor,
  openCaseFinance: async (id) => {
    await go('matters', id);
    detailTab = 'finance';
    refreshWorkspace();
  },
});
const notes = createNotesModule({
  esc,
  icon,
  api,
  command,
  getState: () => S,
  setState: (v) => {
    S = v;
  },
  showModal,
  closeModal,
  toast,
  button,
  dialogError,
  go,
});
const enforcementUI = createEnforcementUI({
  state: () => S,
  esc,
  icon,
  button,
  ib,
  head,
  badge,
  searchToolbar,
  money,
  dateLabel,
  today,
  showModal,
  pageRows,
  footer,
  inputField,
  selectField,
  textareaField,
  matter,
  client,
  pageSize: LIST_PAGE_SIZE,
});
const notificationCenter = createNotificationCenter({
  getState: () => S,
  esc,
  icon,
  onOpen: openNotification,
});
async function openNotification(item) {
  try {
    if (
      !S ||
      !item ||
      !['tasks', 'hearings', 'meetings'].includes(item.table) ||
      !moduleAllowed(item.table)
    )
      return;
    if ($('#overlay-root')?.children.length && !closeModal()) return;
    if (item.table === 'tasks') await go('tasks', null, { resetList: true, taskId: item.id });
    else if (['hearings', 'meetings'].includes(item.table))
      await go(item.table, null, { calendarEvent: item.id, preserveCalendarMode: true });
  } catch (error) {
    toast(error.message, true);
  }
}
function closeCreateMenu() {
  menuOpen = false;
  $('.popup-menu')?.remove();
  $('.create-button')?.setAttribute('aria-expanded', 'false');
}
function headerActions(label, action) {
  return S.actor.role === 'reception' || (S.actor.role === 'trainee' && action === 'new-matter')
    ? ''
    : button(icon('plus') + esc(label), action, '', 'primary');
}
let privacyWindowFocused = true,
  privacyFocus = null;
function setPrivacyCover(hidden, restoreFocus = true) {
  const covered = !!hidden && !!S?.security?.enabled && S.security.policy?.hideOnBlur === true,
    wasCovered = document.body.classList.contains('privacy-covered');
  if (covered && !wasCovered) {
    const element = document.activeElement,
      selection = document.getSelection();
    privacyFocus = {
      element,
      start: typeof element?.selectionStart === 'number' ? element.selectionStart : null,
      end: typeof element?.selectionEnd === 'number' ? element.selectionEnd : null,
      range: selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null,
    };
  }
  document.body.classList.toggle('privacy-covered', covered);
  const shield = $('#privacy-shield');
  if (shield) shield.hidden = !covered;
  for (const id of ['app', 'overlay-root']) {
    const host = document.getElementById(id);
    if (host) {
      host.inert = covered;
      if (covered) host.setAttribute('aria-hidden', 'true');
      else host.removeAttribute('aria-hidden');
    }
  }
  if (!covered && wasCovered) {
    const saved = privacyFocus;
    privacyFocus = null;
    if (restoreFocus && privacyWindowFocused && saved?.element?.isConnected) {
      saved.element.focus({ preventScroll: true });
      if (saved.start !== null && saved.element.setSelectionRange)
        saved.element.setSelectionRange(saved.start, saved.end);
      else if (saved.range?.startContainer.isConnected) {
        const selection = document.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(saved.range);
      }
    }
  }
}
window.addEventListener('blur', () => setPrivacyCover(true));
window.addEventListener('focus', () => {
  if (privacyWindowFocused) setPrivacyCover(false);
});
const lexUI = createLexUI({
  getState: () => S,
  esc,
  icon,
  command,
  onMarket: () => go('market'),
  beforeOpen: () => {
    notificationCenter.close();
    $('#create-menu')?.remove();
    menuOpen = false;
  },
});
function render() {
  if (backgroundEditor || modalConfig?.fullPage) {
    return;
  }
  notes.unmount();
  if (!S) return;
  lexUI.applyTheme();
  const reception = S.actor.role === 'reception';
  if (route === 'settings' ? !settingsAllowed() : !moduleAllowed(route)) {
    route = S.permissions.modules[0] || 'settings';
    selected = null;
    tab = route === 'matters' ? 'Відкрита' : 'all';
  }
  const sections = [
    ['dashboard', 'home', 'Мій день'],
    ['hearings', 'calendar', 'Засідання'],
    ['meetings', 'office', 'Офіс'],
    ['tasks', 'tasks', 'Завдання'],
    ['matters', 'matters', 'Справи'],
    ['pulse', 'board', 'Пульс'],
    ['clients', 'clients', 'Клієнти'],
    ['bills', 'money', 'Розрахунки'],
    ['contacts', 'clients', 'Контакти'],
    ['notes', 'document', 'Нотатки'],
    ['enforcements', 'enforcement', 'Виконавчі провадження'],
    ['market', 'market', 'Маркет'],
  ];
  const visible = sections.filter((x) => moduleAllowed(x[0]));
  $('#app').innerHTML =
    `<div class="layout ${navExpanded ? 'expanded' : ''}"><aside class="sidebar"><div class="brand" title="${esc(PRODUCT_NAME + ' · ' + PRODUCT_DESCRIPTOR)}"><img class="brand-mark" src="logo.svg" alt=""><span class="brand-wordmark"><strong>${esc(PRODUCT_NAME)}</strong><small>${esc(PRODUCT_DESCRIPTOR)}</small></span></div><nav class="nav" aria-label="Основна навігація">${visible.map(([id, i, label]) => `<button data-action="nav" data-route="${id}" class="${route === id ? 'active' : ''}" title="${label}" aria-label="${label}">${icon(i)}<span>${label}</span></button>`).join('')}</nav><div class="nav-bottom"><nav class="nav">${settingsAllowed() ? `<button data-action="nav" data-route="settings" title="Налаштування" aria-label="Налаштування" class="${route === 'settings' ? 'active' : ''}">${icon('settings')}<span>Налаштування</span></button>` : ''}<button data-action="toggle-nav" title="Розгорнути навігацію" aria-label="Розгорнути навігацію">${icon('expand')}<span>Навігація</span></button></nav><div class="local-tag"><span class="dot"></span><span>${S.localDemo ? 'Демо' : 'Підключено'}</span></div></div></aside><main class="main"><header class="topbar"><div class="global-search">${icon('search')}<input id="global-search" placeholder="${reception ? 'Пошук у розкладі' : 'Справи, клієнти й нотатки'}" aria-label="Загальний пошук" autocomplete="off"><span class="key">⌘K</span><div id="search-results"></div></div><div class="topbar-actions">${!reception ? '<div class="create-menu-anchor">' + button(icon('plus') + 'Створити' + icon('down'), 'create-menu', 'aria-label="Створити" title="Створити" aria-expanded="false" aria-controls="create-menu"', 'create-button') + '</div>' : ''}${lexUI.markup()}${notificationCenter.markup()}<button class="profile" data-action="profiles" title="Мій профіль"><span class="avatar">${esc(S.actor.initials || S.actor.name.slice(0, 2))}</span><span class="profile-name">${esc(S.actor.name)}</span>${icon('down')}</button></div></header><div class="mode-strip"><span>${esc(S.settings.firmName)}</span><span class="saved-state">${esc(S.storageLabel)}</span></div><section class="workspace ${route === 'notes' ? 'notes-workspace' : ''} ${selected && ['clients', 'matters'].includes(route) ? 'record-workspace' : ''} ${route === 'matters' && selected ? 'case-workspace' : ''}" id="workspace">${view()}</section></main></div>`;
  wireView();
  setPrivacyCover(!privacyWindowFocused);
}
function view() {
  if (route !== 'hearings') roseGlasses.reset();
  if (route === 'pulse') return pulseUI.view();
  if (route === 'market') return lexUI.market();
  if (route === 'dashboard') return dashboard();
  if (route === 'clients') return selected ? clientDetail() : clientsView();
  if (route === 'matters') return selected ? matterDetail() : mattersView();
  if (route === 'tasks') return tasksView();
  if (route === 'contacts') return contactsView();
  if (route === 'hearings' || route === 'meetings')
    return `<section class="work-surface work-schedule work-${route}" ${workAppearance(S)}>${calendarView()}</section>`;
  if (route === 'bills')
    return `<section class="work-surface work-accounts" ${workAppearance(S)}>${billsView()}</section>`;
  if (route === 'notes') return notes.view();
  if (route === 'enforcements') return enforcementUI.view(tab, query);
  if (route === 'settings') return settingsView();
  return '';
}
function teamHearings() {
  return S.hearings.filter(
    (e) =>
      e.advocateId === S.actor.id ||
      matter(e.matterId)?.memberIds.includes(S.actor.id) ||
      (e.automatic && !e.matterId && S.actor.role !== 'leader'),
  );
}
function compactEmpty(text) {
  return `<p class="inline-empty">${esc(text)}</p>`;
}
function eventFacts(e, hearing) {
  const m = matter(e.matterId);
  if (hearing)
    return `<span class="event-person">У суді: ${esc(userName(e.advocateId))}</span>${courtLabel(e) ? `<span>${esc(courtLabel(e))}</span>` : ''}${!e.restricted ? `${e.courtNumber || m?.courtNumber ? `<span>№ ${esc(e.courtNumber || m.courtNumber)}</span>` : ''}${e.location ? `<span>${esc(e.location)}</span>` : ''}` : ''}`;
  return `<span>${esc(e.room)}</span><span>Учасники: ${esc(e.participants || '—')}</span><span>Запланував: ${esc(userName(e.creatorId))}</span>`;
}
function dashboard() {
  const now = Date.now();
  const top = dashboardUI.headerActions();
  const panels = dashboardUI.view(
    dashboardCards(S, dashboardUI, { button, icon, esc, userName, courtLabel, taskPriorityBadge }, now),
  );
  const date = new Intl.DateTimeFormat('uk-UA', {
    timeZone: 'Europe/Kyiv',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(now);
  return (
    head('Мій день', date.charAt(0).toUpperCase() + date.slice(1), top, 'dashboard-head') + '' + panels
  );
}
function agendaRow(e) {
  const h = e.type === 'hearing';
  const title = e.automatic
    ? calendarName(e, false)
    : h
      ? e.restricted || e.withinMatter
        ? 'Засідання'
        : matter(e.matterId)?.title || 'Засідання'
      : e.title || 'Офісна зустріч';
  return `<div class="agenda-row ${e.automatic ? 'dsa-hearing' : h && hearingSoon(e) ? 'due-soon' : ''}" data-event-id="${e.id}"><div class="agenda-time">${e.showDate ? `<div class="agenda-date">${calendarDateLabel(e.start, { day: 'numeric', month: 'short' })}</div>` : ''}${calendarTime(e.start)}<div class="small muted">${calendarTime(e.end)}</div></div><span class="agenda-marker ${h ? '' : 'teal'}"></span><div class="agenda-content"><button class="table-link agenda-title" data-action="event-detail" data-table="${h ? 'hearings' : 'meetings'}" data-id="${e.id}">${esc(title)}</button><div class="agenda-meta event-facts">${eventFacts(e, h)}</div></div>${ib('chevron', 'event-detail', `data-table="${h ? 'hearings' : 'meetings'}" data-id="${e.id}"`, 'Відкрити подію')}</div>`;
}
function taskRow(t, { withinMatter = false } = {}) {
  const late = taskIsOverdue(t, { today: dashboardDay() });
  return `<div class="task-row ${t.status === 'Виконано' ? 'completed' : late ? 'due-soon' : t.due === dashboardDay() ? 'due-today' : ''}"><input class="task-check" type="checkbox" data-task="${t.id}" aria-label="Виконано: ${esc(t.title)}" ${t.status === 'Виконано' ? 'checked' : ''} ${!t.canEdit ? 'disabled' : ''}><div class="task-content"><div class="task-heading"><button class="table-link task-title" data-action="edit" data-table="tasks" data-id="${t.id}" ${!t.canEdit ? 'disabled' : ''}>${esc(t.title)}</button>${taskPriorityBadge(t, true)}</div><div class="task-date ${late ? 'overdue' : ''}">${dateLabel(t.due)}${t.dueTime ? ' · ' + esc(t.dueTime) : ''}${withinMatter ? '' : ' · ' + esc(matter(t.matterId)?.number || 'Особисте завдання')}</div></div>${withinMatter && t.status === 'Виконано' && t.canDelete ? ib('trash', 'remove-completed-task', `data-id="${t.id}"`, 'Видалити виконане завдання') : ''}</div>`;
}
function searchToolbar(placeholder, extra = '') {
  const clear =
    route === 'tasks' && query ? ib('close', 'clear-task-search', '', 'Очистити пошук завдань') : '';
  return `<div class="toolbar"><div class="actions"><label class="search-field">${icon('search')}<input id="list-search" placeholder="${placeholder}" value="${esc(query)}" aria-label="${placeholder}"></label>${clear}${extra}</div><span class="small muted">${icon('list')} Список</span></div>`;
}
function filterRows(rows, text, extraMatch = () => false) {
  return rows.filter(
    (r) =>
      text(r).toLocaleLowerCase('uk').includes(query.toLocaleLowerCase('uk')) || extraMatch(r, query),
  );
}
function sortable(title, key) {
  return `<button class="sort-button" data-action="sort" data-key="${key}">${title}${sortKey === key ? icon(sortAsc ? 'down' : 'chevron') : ''}</button>`;
}
function sorted(rows) {
  if (!sortKey && listPreferences[route] && !selected) {
    const order = listPreferences[route].order;
    if (order === 'alphabetical' || order === 'alphabetical-desc')
      return [...rows].sort(
        (a, b) =>
          String(a.name || '').localeCompare(String(b.name || ''), 'uk', {
            numeric: true,
            sensitivity: 'base',
            ignorePunctuation: true,
          }) * (order === 'alphabetical-desc' ? -1 : 1),
      );
    const key = order === 'updated' ? 'updatedAt' : 'createdAt';
    return [...rows].sort((a, b) => {
      const delta = (Date.parse(a[key] || a.createdAt) || 0) - (Date.parse(b[key] || b.createdAt) || 0);
      return (
        (delta ||
          String(a.number || a.id).localeCompare(String(b.number || b.id), 'uk', { numeric: true })) *
        (order === 'oldest' ? 1 : -1)
      );
    });
  }
  if (route === 'tasks') {
    const day = dashboardDay(),
      now = Date.now();
    if (!sortKey) return [...rows].sort((a, b) => compareTasks(a, b, { today: day, now }));
    if (sortKey === 'due')
      return [...rows].sort(
        (a, b) =>
          ((a.due || '9999') + (a.dueTime || '23:59')).localeCompare(
            (b.due || '9999') + (b.dueTime || '23:59'),
          ) * (sortAsc ? 1 : -1),
      );
  }
  if (!sortKey) return rows;
  return [...rows].sort(
    (a, b) =>
      String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? ''), 'uk', { numeric: true }) *
      (sortAsc ? 1 : -1),
  );
}
function footer(n) {
  const pages = Math.max(1, Math.ceil(n / LIST_PAGE_SIZE));
  pageNumber = Math.min(pageNumber, pages - 1);
  return `<div class="table-footer"><span>${n ? `${pageNumber * LIST_PAGE_SIZE + 1}–${Math.min((pageNumber + 1) * LIST_PAGE_SIZE, n)} із ${n}` : '0 записів'}</span><div class="actions">${ib('arrow', 'page-prev', '', 'Попередня сторінка')}<span>${pageNumber + 1} / ${pages}</span>${ib('chevron', 'page-next', `data-max="${pages}"`, 'Наступна сторінка')}</div></div>`;
}
function pageRows(rows) {
  pageNumber = Math.min(pageNumber, Math.max(0, Math.ceil(rows.length / LIST_PAGE_SIZE) - 1));
  const ordered = sorted(rows);
  return (
    route === 'matters' && !selected ? favoritesFirst(ordered, S.favoriteMatterIds) : ordered
  ).slice(pageNumber * LIST_PAGE_SIZE, (pageNumber + 1) * LIST_PAGE_SIZE);
}
const filterValues = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const filterMatches = (selection, value) =>
  !filterValues(selection).length ||
  filterValues(selection).some((x) => (Array.isArray(value) ? value.includes(x) : value === x));
function recordListToolbar(placeholder) {
  const prefs = listPreferences[route],
    isMatter = route === 'matters';
  const groups = isMatter
    ? [
        [
          'year',
          'Рік створення',
          clientCreationYears(S.matters).map((year) => [year, year]),
          prefs.year,
        ],
        ['area', 'Напрям', S.settings.areas.map((x) => [x, x]), areaFilter],
        ['stage', 'Стадія', S.settings.stages.map((x) => [x, x]), prefs.stage],
        ['responsible', 'Відповідальний', activeLawyers().map((x) => [x.id, x.name]), prefs.responsible],
        ['client', 'Клієнт', S.clients.map((x) => [x.id, x.name]), prefs.client],
      ]
    : [
        [
          'year',
          'Рік створення',
          clientCreationYears(S.clients).map((year) => [year, year]),
          prefs.year,
        ],
        [
          'kind',
          'Тип клієнта',
          [
            ['person', 'Фізичні особи'],
            ['company', 'Організації'],
          ],
          prefs.kind,
        ],
      ];
  const count = groups.reduce((n, g) => n + filterValues(g[3]).length, 0);
  const choices = groups
    .map(
      ([key, label, options, value], i) =>
        `<details class="record-filter-group" data-filter-key="${esc(key)}"><summary>${label}${filterValues(value).length ? `<span>${filterValues(value).length}</span>` : ''}</summary>${options.length > 8 ? `<input type="search" data-filter-search="${key}" aria-label="Пошук: ${label}" placeholder="Пошук…">` : ''}<div class="record-filter-options">${key === 'year' ? `<label class="record-filter-option"><input type="checkbox" data-list-all="year" ${filterValues(value).length ? '' : 'checked'}><span>Усі роки</span></label>` : ''}${options.map(([v, l]) => `<label class="record-filter-option" data-filter-group="${key}" data-filter-text="${esc(l.toLocaleLowerCase('uk'))}"><input type="checkbox" data-list-filter="${key}" value="${esc(v)}" ${filterValues(value).includes(v) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('') || '<p class="small muted">Немає варіантів</p>'}</div></details>`,
    )
    .join('');
  return `<div class="toolbar record-list-toolbar"><label class="search-field">${icon('search')}<input id="list-search" placeholder="${esc(placeholder)}" value="${esc(query)}" aria-label="${esc(placeholder)}"></label><div class="actions">${
    !isMatter
      ? `<div class="segmented client-scope" role="group" aria-label="Вибір клієнтів">${[
          ['mine', 'Мої клієнти'],
          ['all', 'Усі клієнти'],
        ]
          .map(
            ([value, label]) =>
              `<button type="button" data-action="client-scope" data-scope="${value}" aria-pressed="${prefs.scope === value}" class="${prefs.scope === value ? 'active' : ''}" ${value === 'mine' ? 'title="Створені вами або у справах вашої команди"' : ''}>${label}</button>`,
          )
          .join('')}</div>`
      : ''
  }<select id="record-order" aria-label="Сортування списку">${[
    ['newest', 'Від нових до старих'],
    ['oldest', 'Від старих до нових'],
    ['updated', 'За останньою зміною'],
    ...(!isMatter
      ? [
          ['alphabetical', 'За алфавітом · А–Я'],
          ['alphabetical-desc', 'За алфавітом · Я–А'],
        ]
      : []),
  ]
    .map(([v, l]) => `<option value="${v}" ${v === prefs.order ? 'selected' : ''}>${l}</option>`)
    .join(
      '',
    )}</select><div class="record-filter-anchor">${button(icon('filter') + 'Фільтри' + (count ? ' · ' + count : ''), 'list-filters', `aria-expanded="${prefs.open}" aria-controls="record-filter-menu" aria-haspopup="dialog"`)}${prefs.open ? `<section id="record-filter-menu" class="record-filter-menu" role="dialog" aria-label="Фільтри списку"><div class="record-filter-head"><strong>Фільтри</strong>${ib('close', 'close-list-filters', '', 'Закрити фільтри')}</div><div class="record-filter-body">${choices}</div><div class="record-filter-footer">${button('Скинути', 'reset-list-filters', '', 'link')}${button('Готово', 'close-list-filters', '', 'primary')}</div></section>` : ''}</div></div></div>`;
}
function closeListFilters(focus = false) {
  if (!listPreferences[route]?.open) return;
  listPreferences[route].open = false;
  $('#record-filter-menu')?.remove();
  const button = $('[data-action="list-filters"]');
  button?.setAttribute('aria-expanded', 'false');
  if (focus) button?.focus();
}
function criminalNumberWithCopy(m, fallback = '') {
  return m.criminalProceedingNumber
    ? `<span class="court-number-copy"><span>${esc(m.criminalProceedingNumber)}</span>${ib('copy', 'copy-criminal', `data-id="${esc(m.id)}"`, 'Скопіювати номер КП')}</span>`
    : esc(fallback);
}
function courtNumberWithCopy(m, fallback = '') {
  return m.courtNumber
    ? `<span class="court-number-copy"><span>${esc(m.courtNumber)}</span>${ib('copy', 'copy-court', `data-id="${esc(m.id)}"`, 'Скопіювати судовий номер')}</span>`
    : esc(fallback);
}
function rowFolderButton(record, table) {
  const folder = record.folders?.[0],
    attrs = `data-table="${table}" data-id="${esc(record.id)}"`;
  return folder
    ? ib(
        'folder',
        'open-link',
        `${attrs} data-folder="${esc(folder.id)}"`,
        'Відкрити папку ' + (table === 'clients' ? 'клієнта' : 'справи') + ': ' + folder.name,
      )
    : record.canEdit
      ? ib(
          'folder',
          'pick-folder',
          attrs,
          'Прив’язати папку ' + (table === 'clients' ? 'клієнта' : 'справи'),
        )
      : ib('folder', 'no-folder', `${attrs} disabled`, 'Папку не прив’язано');
}
function contactValues(value, field = 'phone') {
  return field === 'phone'
    ? phoneValues(value)
    : [
        ...new Set(
          String(value || '')
            .split(/[;,\r\n]+/u)
            .map((v) => v.trim())
            .filter(Boolean),
        ),
      ];
}
function contactValueList(record, table, field = 'phone') {
  const values = contactValues(record?.[field], field);
  return values.length
    ? '<span class="contact-value-list">' +
        values
          .map(
            (value) =>
              '<span class="contact-value-row contact-value-' +
              field +
              '"><span title="' +
              esc(value) +
              '">' +
              esc(value) +
              '</span>' +
              ib(
                'copy',
                'copy-contact',
                `data-table="${table}" data-id="${esc(record.id)}" data-field="${field}" data-value="${esc(value)}"`,
                field === 'phone' ? 'Скопіювати номер ' + value : 'Скопіювати адресу ' + value,
              ) +
              '</span>',
          )
          .join('') +
        '</span>'
    : '—';
}
function matterIdentifiers(m) {
  return (
    '<div class="matter-identifiers">' +
    (m.criminalProceedingNumber
      ? '<div class="matter-identifier"><span class="identifier-label">КП</span>' +
        criminalNumberWithCopy(m) +
        '</div>'
      : '') +
    (m.courtNumber
      ? '<div class="matter-identifier"><span class="identifier-label">Судова справа</span>' +
        courtNumberWithCopy(m) +
        '</div>'
      : '') +
    '</div>'
  );
}
function clientsView() {
  const mine = new Set(
    S.matters.filter((m) => m.memberIds.includes(S.actor.id)).flatMap((m) => m.clientIds),
  );
  const prefs = listPreferences.clients;
  const rows = filterRows(
    S.clients.filter(
      (c) =>
        (prefs.scope !== 'mine' || c.creatorId === S.actor.id || mine.has(c.id)) &&
        filterMatches(prefs.kind, c.kind) &&
        filterMatches(prefs.year, clientCreatedYear(c)),
    ),
    (c) => [c.name, c.phone, formatPhoneList(c.phone), c.email, c.taxId].join(' '),
    (c, q) => phoneSearchMatches(c.phone, q),
  );
  return (
    head(
      'Клієнти',
      'Спільний довідник контактів і реквізитів',
      headerActions('Новий клієнт', 'new-client'),
    ) +
    `<div class="panel">${recordListToolbar('Знайти клієнта…')}${
      rows.length
        ? `<div class="table-wrap"><table><thead><tr><th>${sortable('ПІБ / назва', 'name')}</th><th>Телефон</th><th>Електронна пошта</th><th>Справи</th><th></th></tr></thead><tbody>${pageRows(
            rows,
          )
            .map(
              (c) =>
                `<tr><td><div class="client-initial"><span class="avatar">${
                  c.kind === 'company'
                    ? icon('building')
                    : esc(
                        c.name
                          .split(' ')
                          .map((x) => x[0])
                          .slice(0, 2)
                          .join(''),
                      )
                }</span><button class="table-link" data-action="open-client" data-id="${c.id}">${esc(c.name)}<div class="cell-sub">${c.kind === 'company' ? 'Організація' : 'Фізична особа'}</div></button></div></td><td>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients')}</td><td>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients', 'email')}</td><td>${S.matters.filter((m) => m.clientIds.includes(c.id)).length} доступних</td><td class="right"><div class="row-record-actions">${rowFolderButton(c, 'clients')}${c.canEdit ? ib('edit', 'edit', `data-table="clients" data-id="${c.id}"`, 'Редагувати клієнта') : ''}</div></td></tr>`,
            )
            .join('')}</tbody></table></div>`
        : empty(
            prefs.scope === 'mine' &&
              !query &&
              !filterValues(prefs.kind).length &&
              !filterValues(prefs.year).length
              ? 'Моїх клієнтів поки немає'
              : 'Клієнтів не знайдено',
            query || filterValues(prefs.year).length || filterValues(prefs.kind).length
              ? 'Змініть пошук або фільтри.'
              : prefs.scope === 'mine'
                ? ''
                : 'Додайте першу картку клієнта.',
            'new-client',
            'Новий клієнт',
            'clients',
          )
    }${footer(rows.length)}</div>`
  );
}
function smallMatterTable(rows) {
  return rows.length
    ? `<table><thead><tr><th>Справа</th><th>Стадія</th></tr></thead><tbody>${rows.map((m) => `<tr><td><button class="table-link" data-action="open-matter" data-id="${m.id}">${esc(m.number)} · ${esc(m.title)}</button></td><td>${esc(m.stage)}</td></tr>`).join('')}</tbody></table>`
    : compactEmpty('Немає доступних справ.');
}
function clientDetail() {
  const c = client(selected);
  if (!c) return empty('Клієнта не знайдено', 'Поверніться до довідника.');
  const permittedMatters = S.matters.filter((m) => m.clientIds.includes(c.id)),
    ranked = prioritizeDashboardMatters({
      ...S,
      matters: permittedMatters.map((m) => ({
        ...m,
        memberIds: [...new Set([...m.memberIds, S.actor.id])],
      })),
    }),
    matters = [
      ...ranked.map((row) => permittedMatters.find((m) => m.id === row.matter.id)),
      ...permittedMatters
        .filter((m) => m.status === 'Закрита')
        .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))),
    ];
  const ids = new Set(matters.map((m) => m.id));
  const events = [
    ...S.hearings
      .filter((e) => ids.has(e.matterId))
      .map((e) => ({ ...e, type: 'hearing', showDate: true })),
    ...S.meetings
      .filter((e) => ids.has(e.matterId))
      .map((e) => ({ ...e, type: 'meeting', showDate: true })),
  ]
    .filter((e) => e.start && kyivDay(e.start) >= today())
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const tabs = [
    ['overview', 'Огляд'],
    ['cases', `Справи · ${matters.length}`],
    ['events', 'Зустрічі й засідання'],
  ];
  if (!tabs.some(([id]) => id === detailTab)) detailTab = 'overview';
  const header = `<div class="record-location">${button(icon('arrow') + 'Назад', 'record-back', '', 'back-button')}<div class="breadcrumb"><button data-action="nav" data-route="clients">Клієнти</button><span>/</span>${esc(c.name)}</div></div><div class="detail-head client-head"><div><span class="matter-number">${c.kind === 'company' ? 'Організація' : 'Фізична особа'}</span><h1>${esc(c.name)}</h1><div class="detail-meta"><span>Доступні справи: ${matters.length}</span>${c.phone ? `<span>${contactValueList(c, 'clients')}</span>` : ''}${c.taxId ? `<span>Ідентифікатор ${esc(c.taxId)}</span>` : ''}</div></div><div class="actions">${recordFolderButton(c, 'clients')}${matters.length ? button(icon('document') + 'Звіт для клієнта', 'report', `data-scope="client" data-id="${c.id}"`) : ''}${c.canEdit ? button(icon('edit') + 'Редагувати', 'edit', `data-table="clients" data-id="${c.id}"`) : ''}${button(icon('plus') + 'Справа', 'new-matter', `data-client="${c.id}"`, 'primary')}</div></div><div class="tabs compact record-tabs">${tabs.map(([id, label]) => `<button data-action="detail-tab" data-value="${id}" class="${detailTab === id ? 'active' : ''}">${label}</button>`).join('')}</div>`;
  if (detailTab === 'cases') return header + `<div class="panel">${smallMatterTable(matters)}</div>`;
  if (detailTab === 'events')
    return (
      header +
      `<div class="panel"><div class="panel-title"><h3>Найближчі події в доступних справах</h3></div>${events.length ? events.map(agendaRow).join('') : compactEmpty('Найближчих подій немає.')}</div>`
    );
  return (
    header +
    `<div class="client-record-grid record-density"><div class="stack"><section class="panel client-facts-panel"><div class="panel-title"><h3>Контакти й реквізити</h3></div><div class="panel-body"><dl class="definition"><dt>Телефон</dt><dd>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients')}</dd><dt>Ел. пошта</dt><dd>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients', 'email')}</dd><dt>Ідентифікатор</dt><dd>${esc(c.taxId || '—')}</dd><dt>Адреса</dt><dd>${esc(c.address || '—')}</dd><dt>Додано</dt><dd>${dateLabel(c.createdAt)} · ${esc(userName(c.creatorId))}</dd></dl></div></section>${clientContractPanel(c)}</div><section class="panel client-cases"><div class="panel-title"><h3>Справи клієнта</h3>${button('Усі · ' + matters.length, 'detail-tab', 'data-value="cases"', 'link')}</div>${
      matters.length
        ? matters
            .slice(0, 6)
            .map(
              (m) =>
                `<div class="compact-case"><button class="table-link" data-action="open-matter" data-id="${m.id}">${esc(m.number)} · ${esc(m.title)}</button>${matterIdentifiers(m)}<div class="cell-sub">${esc(m.stage)}</div><div class="case-caption">${matterBadge(m)}<span>${esc(userName(m.responsibleId))}</span></div></div>`,
            )
            .join('')
        : compactEmpty('Доступних справ поки немає.')
    }</section><div class="stack"><section class="panel"><div class="panel-title"><h3>Найближчі події</h3>${events.length > 2 ? button('Усі', 'detail-tab', 'data-value="events"', 'link') : ''}</div>${events.length ? events.slice(0, 2).map(agendaRow).join('') : compactEmpty('Зустрічей і засідань поки немає.')}</section>${isLeader() ? `<section class="panel"><div class="panel-title"><h3>Керування карткою</h3></div><div class="panel-body actions">${button('Об’єднати дубль', 'merge-client', `data-id="${c.id}"`)}${button(icon('trash') + 'Видалити', 'remove', `data-table="clients" data-id="${c.id}"`, 'danger')}</div></section>` : ''}<p class="access-caption">${icon('lock')}Спільні контакти клієнта. Справи та фінанси відкриваються за окремими правами.</p></div></div>`
  );
}
function matterFavoriteButton(m) {
  const favorite = S.favoriteMatterIds?.includes(m.id) === true;
  return `<button type="button" class="icon-btn matter-favorite ${favorite ? 'is-favorite' : ''}" data-action="matter-favorite" data-id="${esc(m.id)}" aria-pressed="${favorite}" aria-label="${favorite ? 'Прибрати з обраних' : 'Додати до обраних'}" title="${favorite ? 'Прибрати з обраних' : 'Додати до обраних'}">${icon('star')}</button>`;
}
function mattersView() {
  const lawyers = matterTeamLawyers(S),
    prefs = listPreferences.matters,
    favorites = new Set(S.favoriteMatterIds || []);
  let rows = mattersForTeamLawyer(
    S.matters,
    S.actor.id,
    lawyers.some((u) => u.id === prefs.lawyer) ? prefs.lawyer : '',
  ).filter(
    (m) =>
      (tab === 'favorites'
        ? favorites.has(m.id)
        : tab === 'all' || tab === 'board' || m.status === tab) &&
      filterMatches(areaFilter, m.area) &&
      filterMatches(prefs.stage, m.stage) &&
      filterMatches(prefs.responsible, m.responsibleId) &&
      filterMatches(prefs.client, m.clientIds) &&
      filterMatches(prefs.year, clientCreatedYear(m)),
  );
  rows = filterRows(rows, (m) =>
    [
      m.number,
      m.title,
      searchCourts(m),
      m.criminalProceedingNumber,
      ...m.clientIds.map((id) => client(id)?.name),
    ].join(' '),
  );
  const tabs = [
    ['Відкрита', 'Відкриті'],
    ['all', 'Усі'],
    ['favorites', 'Обрані'],
    ['Призупинена', 'Призупинені'],
    ['Закрита', 'Закриті'],
    ['board', 'Стадії справ'],
  ];
  return (
    head(
      'Справи',
      'Усі матеріали справи в одному місці',
      courtsUI.proposalButton() + headerActions('Нова справа', 'new-matter'),
    ) +
    `<div class="matter-list-navigation"><div class="tabs matter-status-tabs">${tabs.map(([value, label]) => `<button data-action="tab" data-value="${value}" class="${tab === value ? 'active' : ''}" aria-pressed="${tab === value}">${label}</button>`).join('')}</div>${lawyers.length ? `<div class="matter-team-shortcuts" role="group" aria-label="Спільні справи з юристами">${lawyers.map((u) => `<button data-action="matter-team-lawyer" data-id="${esc(u.id)}" aria-pressed="${prefs.lawyer === u.id}" title="Мої спільні справи з ${esc(u.name)}" class="matter-team-lawyer ${prefs.lawyer === u.id ? 'active' : ''}">${esc(u.label)}</button>`).join('')}</div>` : ''}</div>${
      tab === 'board'
        ? boardView(rows.filter((m) => m.status !== 'Закрита'))
        : `<div class="panel">${recordListToolbar('Знайти справу…')}${
            rows.length
              ? `<div class="table-wrap"><table><thead><tr><th>${sortable('Справа', 'number')}</th><th>Клієнт</th><th>Стан</th><th>Стадія</th><th>Відповідальний</th><th></th></tr></thead><tbody>${pageRows(
                  rows,
                )
                  .map(
                    (m) =>
                      `<tr><td><div class="matter-list-title">${matterFavoriteButton(m)}<button class="table-link" data-action="open-matter" data-id="${m.id}">${esc(m.number)} · ${esc(m.title)}</button></div><div class="cell-sub matter-list-sub">${esc(m.area)}${m.criminalProceedingNumber ? ' · КП № ' + criminalNumberWithCopy(m) : ''}${m.courtNumber ? ' · Суд № ' + courtNumberWithCopy(m) : ''}</div></td><td>${m.clientIds.map((id) => esc(client(id)?.name || '—')).join('<br>')}</td><td>${matterBadge(m)}</td><td>${esc(m.stage)}</td><td>${esc(userName(m.responsibleId))}</td><td class="right"><div class="row-record-actions">${rowFolderButton(m, 'matters')}${m.canEdit ? ib('edit', 'edit', `data-table="matters" data-id="${m.id}"`, 'Редагувати справу') : ''}</div></td></tr>`,
                  )
                  .join('')}</tbody></table></div>`
              : tab === 'favorites'
                ? compactEmpty(
                    query
                      ? 'Обраних справ за цим пошуком немає.'
                      : 'Натисніть зірочку біля справи, щоб закріпити її для себе.',
                  )
                : empty(
                    'Справ не знайдено',
                    query ? 'Змініть пошук або фільтри.' : 'Створіть нову справу та призначте команду.',
                    'new-matter',
                    'Нова справа',
                    'matters',
                  )
          }${footer(rows.length)}</div>`
    }`
  );
}
function canMoveBoardMatter(m) {
  return Boolean(m?.canEdit && moduleAllowed('matters') && m.status !== 'Закрита');
}
function boardView(rows) {
  const groups = new Map(S.settings.stages.map((stage) => [stage, []]));
  for (const m of rows) {
    if (!groups.has(m.stage)) groups.set(m.stage, []);
    groups.get(m.stage).push(m);
  }
  const groupsToShow = [...groups].filter(([, cards]) => boardExpandedStages || cards.length);
  const tools = `<div class="board-toolbar panel">${recordListToolbar('Знайти справу…')}<div class="board-view-tools"><button type="button" class="btn" data-action="board-toggle-stages" aria-pressed="${boardExpandedStages}">Показати порожні стадії</button></div></div>`;
  const columns = groupsToShow
    .map(
      ([stage, cards]) =>
        `<section class="board-col" data-stage="${esc(stage)}"><h3>${esc(stage || 'Без стадії')}<span>${cards.length}</span></h3>${cards.map(boardMatterCard).join('')}</section>`,
    )
    .join('');
  return (
    tools +
    (rows.length || boardExpandedStages
      ? `<div class="board" aria-label="Стадії справ">${columns}</div>`
      : compactEmpty('Немає справ за цими умовами.'))
  );
}
function boardMatterCard(m) {
  const editable = canMoveBoardMatter(m),
    id = esc(m.id),
    number = esc(m.number);
  const assignee = S.users.find((u) => u.id === m.responsibleId);
  return `<article class="matter-card" data-id="${id}" ${editable ? 'draggable="true"' : ''}><div class="number">${number}</div>
  <h4><button type="button" class="board-card-title" data-action="open-matter" data-id="${id}" aria-label="${esc(m.number + ' · ' + m.title)}">${esc(m.title)}</button></h4>
  <p>${esc(
    m.clientIds
      .map((id) => client(id)?.name)
      .filter(Boolean)
      .join(', '),
  )}</p>
  <div class="card-bottom"><span class="avatar" title="${esc(assignee?.name || 'Відповідального не призначено')}">${esc(assignee?.initials || 'Ю')}</span><span class="small muted">${esc(m.area)}</span></div>
  ${editable ? `<details class="board-stage-tools" data-board-tools="${id}"><summary>${icon('down')}Змінити стадію</summary><form class="board-stage-menu" data-board-move="${id}"><select name="stage" aria-label="Нова стадія справи ${number}">${stageOptionsHTML(m, S.settings.stages, esc)}</select><button type="submit" class="btn">Перемістити</button></form></details>` : ''}
 </article>`;
}
async function moveBoardMatter(id, stage, focusTarget = null) {
  const m = matter(id),
    validStage =
      S.settings.stages.includes(stage) &&
      (!CRIMINAL_STAGES.includes(stage) || /криміналь/iu.test(m?.area || ''));
  if (!canMoveBoardMatter(m) || stage === m.stage || !validStage) return;
  const started = S.actor.id;
  if (focusTarget) focusTarget.disabled = true;
  try {
    await command({ type: 'save', table: 'matters', id, version: m.version, data: { stage } });
    if (S?.actor.id !== started || route !== 'matters' || tab !== 'board' || selected) return;
    const openTools = $('[data-board-tools="' + CSS.escape(id) + '"]');
    if (openTools) openTools.open = false;
    refreshWorkspace();
    const card = $('.board-card-title[data-id="' + CSS.escape(id) + '"]');
    if (card) {
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else $('[data-action=board-toggle-stages]')?.focus({ preventScroll: true });
    toast('Стадію справи змінено.');
  } catch (error) {
    if (S?.actor.id !== started) return;
    toast(error.message, true);
  } finally {
    if (focusTarget?.isConnected) {
      focusTarget.disabled = false;
      focusTarget.focus({ preventScroll: true });
    }
  }
}
function wireBoard() {
  const board = $('#workspace .board');
  if (!board) return;
  board.querySelectorAll('[data-board-move]').forEach((form) =>
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      void moveBoardMatter(
        form.dataset.boardMove,
        form.elements.stage.value,
        form.querySelector('button'),
      );
    }),
  );
  let dragging = '';
  board.querySelectorAll('.matter-card').forEach((card) =>
    card.addEventListener('click', (event) => {
      if (!event.target.closest('button,details')) card.querySelector('.board-card-title')?.click();
    }),
  );
  board.querySelectorAll('.matter-card[draggable=true]').forEach((card) => {
    card.addEventListener('dragstart', (event) => {
      if (event.target.closest('select, summary, form')) {
        event.preventDefault();
        return;
      }
      dragging = card.dataset.id;
      event.dataTransfer.setData('text/plain', dragging);
      event.dataTransfer.effectAllowed = 'move';
    });
    card.addEventListener('dragend', () => {
      dragging = '';
      board.querySelector('.dragover')?.classList.remove('dragover');
    });
  });
  board.querySelectorAll('.board-col').forEach((col) => {
    col.addEventListener('dragover', (event) => {
      if (!dragging || !S.settings.stages.includes(col.dataset.stage)) return;
      event.preventDefault();
      col.classList.add('dragover');
    });
    col.addEventListener('dragleave', (event) => {
      if (!col.contains(event.relatedTarget)) col.classList.remove('dragover');
    });
    col.addEventListener('drop', (event) => {
      event.preventDefault();
      col.classList.remove('dragover');
      const id = dragging;
      dragging = '';
      if (id) void moveBoardMatter(id, col.dataset.stage);
    });
  });
}

function matterDetail() {
  const m = matter(selected);
  if (!m) return empty('Справа недоступна', 'Перевірте профіль і доступ до команди.');
  const tabs = [
    ['overview', 'Огляд'],
    ['notes', 'Нотатки'],
    ['activity', 'Події й завдання'],
    ['tasks', 'Завдання'],
    ['calendar', 'Календар'],
    ['team', 'Команда'],
    ...(moduleAllowed('enforcements') ? [['enforcements', 'Виконання']] : []),
    ...(m.canFinance
      ? [
          ['finance', 'Розрахунки'],
          ['time', 'Робота й послуги'],
          ['billing', 'Рахунки й акти'],
        ]
      : []),
  ];
  if (S.actor.role === 'trainee') {
    for (let i = tabs.length - 1; i >= 0; i--) {
      const key = {
        tasks: 'tasks',
        documents: 'documents',
        calendar: 'hearings',
        finance: 'bills',
        time: 'bills',
        billing: 'bills',
      }[tabs[i][0]];
      if (key && !moduleAllowed(key)) tabs.splice(i, 1);
    }
  }
  if (
    !tabs.some(([id]) => id === detailTab) &&
    !(detailTab === 'hearing-history' && moduleAllowed('hearings')) &&
    !(detailTab === 'activity' && tabs.some(([id]) => ['tasks', 'calendar'].includes(id)))
  )
    detailTab = 'overview';
  const group = (v) =>
    ['activity', 'tasks', 'calendar', 'hearing-history'].includes(v)
      ? 'activity'
      : ['finance', 'time', 'billing'].includes(v)
        ? 'finance'
        : v;
  const active = group(detailTab);
  const groups = [
    ['overview', 'Огляд'],
    ['activity', 'Події й завдання'],
    ['notes', 'Нотатки'],
    ['team', 'Команда'],
    ['enforcements', 'Виконання'],
    ['finance', 'Фінанси'],
  ].filter(([v]) => tabs.some(([id]) => group(id) === v));
  const groupTarget = (v) => (v === 'activity' ? 'activity' : tabs.find(([id]) => group(id) === v)?.[0]);
  return (
    `<div class="record-location">${button(icon('arrow') + 'Назад', 'record-back', '', 'back-button')}<div class="breadcrumb"><button data-action="nav" data-route="matters">Справи</button> / ${esc(m.number)}</div></div><div class="detail-head"><div><h1>${esc(m.title)}</h1><div class="detail-meta">${matterBadge(m)}<span>${esc(m.area)}</span></div></div><div class="actions">${matterFavoriteButton(m)}${recordFolderButton(m, 'matters')}${button(icon('document') + 'Звіт по справі', 'report', `data-scope="matter" data-id="${m.id}"`)}${m.canEdit ? button(icon('edit') + 'Редагувати', 'edit', `data-table="matters" data-id="${m.id}"`, 'case-edit-action') : ''}${m.canDelete ? ib('trash', 'remove', `data-table="matters" data-id="${m.id}"`, 'Видалити справу') : ''}</div></div>` +
    `<div class="tabs compact record-tabs">${groups.map(([id, label]) => `<button data-action="detail-tab" data-value="${groupTarget(id)}" class="${active === id ? 'active' : ''}">${label}</button>`).join('')}</div>${
      active === 'finance'
        ? `<div class="record-subnav" aria-label="${active === 'finance' ? 'Фінансові розділи' : 'Події та завдання'}">${tabs
            .filter(([id]) => group(id) === active)
            .map(([id, label]) =>
              button(
                label,
                'detail-tab',
                `data-value="${id}" aria-pressed="${detailTab === id}"`,
                detailTab === id ? 'active' : '',
              ),
            )
            .join('')}</div>`
        : ''
    }${teamJoinPanel(m)}${matterContent(m)}`
  );
}
const roadmapUI = createRoadmapUI({
  state: () => S,
  command,
  esc,
  icon,
  button,
  showModal,
  closeModal,
  render: () => refreshWorkspace(),
  toast,
  userName,
  today,
  refresh: async () => {
    const boot = await api('boot');
    S = boot.snapshot;
  },
});
const matterNotes = createMatterNotes({
  api,
  state: () => S,
  command,
  refresh: async () => {
    const boot = await api('boot');
    S = boot.snapshot;
  },
  esc,
});
const matterFinance = createMatterFinance({
  state: () => S,
  command,
  esc,
  button,
  icon,
  money,
  dateLabel,
  today,
  openEditor,
  refresh: () => refreshWorkspace(),
  reload: async () => {
    const result = await api('boot');
    if (!result.locked) S = result.snapshot;
  },
});
function matterContent(m) {
  if (detailTab === 'enforcements' && moduleAllowed('enforcements')) return enforcementUI.inMatter(m);
  if (detailTab === 'notes') return matterNotes.panel(m);
  if (['activity', 'tasks', 'calendar', 'hearing-history'].includes(detailTab)) return matterActivity(m);
  if (detailTab === 'team')
    return `<div class="panel"><div class="panel-title"><h3>Команда справи</h3>${m.canManageTeam ? button('Змінити команду', 'edit', `data-table="matters" data-id="${m.id}"`) : ''}</div>${m.memberIds.map((id) => `<div class="team-person"><span class="avatar large">${esc(S.users.find((x) => x.id === id)?.initials || 'Ю')}</span><div class="person-detail"><div class="person-name">${esc(userName(id))}</div><div class="person-role">${esc(roleLabel(S.users.find((x) => x.id === id)?.role))}${m.responsibleId === id ? ' · відповідальний' : ''}</div></div>${badge('Учасник', 'green')}</div>`).join('')}</div>`;
  if (detailTab === 'finance') return financePanel(m);
  if (detailTab === 'time')
    return timePanel(
      S.timeEntries.filter((t) => t.matterId === m.id),
      m.id,
    );
  if (detailTab === 'billing')
    return billsPanel(
      S.bills.filter((b) => b.matterId === m.id),
      m.id,
    );
  return matterOverview(m);
}
function pastCaseHearings(m, now = Date.now()) {
  if (!moduleAllowed('hearings')) return [];
  return S.hearings
    .filter(
      (event) =>
        !event.restricted &&
        event.matterId === m.id &&
        event.start &&
        calendarEventInstant(event.end || event.start) <= now,
    )
    .sort((a, b) => calendarEventInstant(b.start) - calendarEventInstant(a.start));
}
function matterActivity(m) {
  const canTasks = moduleAllowed('tasks'),
    canHearings = moduleAllowed('hearings'),
    canMeetings = moduleAllowed('meetings');
  const tasks = canTasks ? S.tasks.filter((t) => t.matterId === m.id) : [],
    open = tasks
      .filter((t) => t.status !== 'Виконано')
      .sort((a, b) => compareTasks(a, b, { today: today() })),
    done = tasks
      .filter((t) => t.status === 'Виконано')
      .sort((a, b) =>
        String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)),
      );
  const events = [
    ...(canHearings
      ? S.hearings.filter((e) => e.matterId === m.id).map((e) => ({ ...e, type: 'hearing' }))
      : []),
    ...(canMeetings
      ? S.meetings.filter((e) => e.matterId === m.id).map((e) => ({ ...e, type: 'meeting' }))
      : []),
  ]
    .filter((e) => e.start)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const now = Date.now(),
    upcoming = events.filter((e) => calendarEventInstant(e.end || e.start) > now);
  const pastMeetings = events
    .filter((e) => e.type === 'meeting' && calendarEventInstant(e.end || e.start) <= now)
    .reverse();
  const pastHearings = pastCaseHearings(m, now);
  return `<div class="record-density case-activity"><div class="case-activity-history">${roadmapUI.panel(m, { expandedByDefault: true })}</div><div class="case-activity-work">${canHearings || canMeetings ? `<section class="panel case-activity-events" id="case-activity-events"><div class="panel-title"><h3>Події справи</h3><div class="actions">${matterWrite(m, 'hearings') ? button('+ Засідання', 'new-hearing', `data-matter="${m.id}"`, 'link') : ''}${matterWrite(m, 'meetings') ? button('+ Зустріч', 'new-meeting', `data-matter="${m.id}"`, 'link') : ''}</div></div>${upcoming.length ? upcoming.slice(0, 2).map(caseAgendaRow).join('') : compactEmpty('Майбутніх подій немає.')}${upcoming.length > 2 ? `<details class="case-activity-more"><summary>Ще події · ${upcoming.length - 2}</summary>${upcoming.slice(2).map(caseAgendaRow).join('')}</details>` : ''}${canHearings ? `<details class="case-activity-past" id="case-hearing-history" ${detailTab === 'hearing-history' ? 'open' : ''}><summary>Історія засідань${pastHearings.length ? ' · ' + pastHearings.length : ''}</summary>${pastHearings.length ? pastHearings.map((e) => caseAgendaRow({ ...e, type: 'hearing' }, { fullDate: true })).join('') : compactEmpty('Минулих засідань у цій справі немає.')}</details>` : ''}${pastMeetings.length ? `<details class="case-activity-past" id="case-meeting-history"><summary>Минулі зустрічі · ${pastMeetings.length}</summary>${pastMeetings.map((e) => caseAgendaRow(e, { fullDate: true })).join('')}</details>` : ''}</section>` : ''}${
    canTasks
      ? `<section class="panel case-activity-tasks" id="case-activity-tasks"><div class="panel-title"><h3>Завдання справи</h3><div class="actions">${matterWrite(m, 'tasks') ? button('Шаблон', 'apply-template', `data-matter="${m.id}"`, 'link') + button('+ Додати', 'new-task', `data-matter="${m.id}"`, 'link') : ''}</div></div>${
          open.length
            ? open
                .slice(0, 5)
                .map((t) => taskRow(t, { withinMatter: true }))
                .join('')
            : compactEmpty('Невиконаних завдань немає.')
        }${
          open.length > 5
            ? `<details class="case-activity-more"><summary>Ще завдання · ${open.length - 5}</summary>${open
                .slice(5)
                .map((t) => taskRow(t, { withinMatter: true }))
                .join('')}</details>`
            : ''
        }${done.length ? `<details class="completed-matter-tasks"><summary>Виконані завдання · ${done.length}</summary>${done.map((t) => taskRow(t, { withinMatter: true })).join('')}</details>` : ''}</section>`
      : ''
  }</div></div>`;
}
// The case card presents identifiers first. Work summaries never repeat the case title.
function matterOverview(m) {
  const tasks = S.tasks
    .filter((t) => t.matterId === m.id && t.status !== 'Виконано')
    .sort((a, b) => compareTasks(a, b, { today: today() }));
  const events = [
    ...S.hearings.filter((e) => e.matterId === m.id).map((e) => ({ ...e, type: 'hearing' })),
    ...S.meetings.filter((e) => e.matterId === m.id).map((e) => ({ ...e, type: 'meeting' })),
  ]
    .filter((e) => e.start && new Date(e.end || e.start).getTime() > Date.now())
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const previousHearings = pastCaseHearings(m),
    colleagues = m.memberIds.filter((id) => id !== m.responsibleId),
    criminal =
      /криміналь/iu.test(m.area || '') || m.criminalProceedingNumber || m.criminalProceedingDate;
  return `<div class="record-density case-overview"><div class="case-primary"><section class="panel case-facts"><div class="panel-title"><h3>Реквізити справи</h3>${button('Хід справи' + icon('chevron'), 'detail-tab', 'data-value="activity"', 'link case-history-link')}</div>${courtsUI.instanceBar(m)}<div class="panel-body case-facts-grid"><dl class="definition case-court-facts">${criminal ? `<dt>Номер КП</dt><dd class="emphasis">${criminalNumberWithCopy(m, 'Не зазначено')}</dd><dt>Дата реєстрації КП</dt><dd>${dateLabel(m.criminalProceedingDate)}</dd>` : ''}<dt>Судовий номер</dt><dd class="emphasis">${courtNumberWithCopy(m, 'Не зазначено')}</dd><dt>Суд</dt><dd>${esc(m.court || 'Не зазначено')}</dd><dt>Суддя</dt><dd>${esc(m.judge || 'Не зазначено')}</dd>${courtsUI.summary(m)}</dl><div class="case-management"><dl class="definition"><dt>Поточний етап</dt><dd><select id="matter-stage" data-id="${m.id}" aria-label="Поточний етап справи" ${m.canEdit ? '' : 'disabled'}>${stageOptionsHTML(m, S.settings.stages, esc)}</select></dd><dt>Відповідальний</dt><dd>${esc(userName(m.responsibleId))}</dd>${
    colleagues.length
      ? `<dt>Команда</dt><dd><div class="team-inline">${colleagues
          .slice(0, 4)
          .map((id) => `<span>${esc(userName(id))}</span>`)
          .join('')}</div></dd>`
      : ''
  }</dl>${button('Склад команди', 'detail-tab', 'data-value="team"', 'link case-team-link')}</div></div>${courtsUI.cards(m)}${m.related ? `<dl class="definition case-related"><dt>Пов’язані особи</dt><dd>${esc(m.related)}</dd></dl>` : ''}${m.description ? `<div class="case-description"><div class="section-label">Опис справи</div>${m.description.length > 260 ? `<details class="long-note"><summary>${esc(m.description.slice(0, 200))}…</summary><p class="note-content">${esc(m.description)}</p></details>` : `<p class="note-content">${esc(m.description)}</p>`}</div>` : ''}<div class="case-record-meta">Створено ${dateLabel(m.createdAt)} · ${esc(userName(m.creatorId))}</div></section><div class="case-work-grid"><section class="panel case-upcoming"><div class="panel-title"><h3>Найближчі події</h3><div class="actions">${matterWrite(m, 'hearings') ? button('+ Засідання', 'new-hearing', `data-matter="${m.id}"`, 'link') : ''}${matterWrite(m, 'meetings') ? button('+ Зустріч', 'new-meeting', `data-matter="${m.id}"`, 'link') : ''}</div></div>${events.length ? events.slice(0, 2).map(caseAgendaRow).join('') : compactEmpty('Подій поки немає.')}${events.length > 2 || moduleAllowed('hearings') ? `<div class="panel-tail case-event-links">${events.length > 2 ? button('Усі події · ' + events.length, 'detail-tab', 'data-value="calendar"', 'link') : ''}${moduleAllowed('hearings') ? button('Історія засідань' + (previousHearings.length ? ' · ' + previousHearings.length : ''), 'detail-tab', 'data-value="hearing-history"', 'link') : ''}</div>` : ''}</section><section class="panel case-tasks"><div class="panel-title"><h3>Поточні завдання</h3>${matterWrite(m, 'tasks') ? button('+ Додати', 'new-task', `data-matter="${m.id}"`, 'link') : ''}</div>${
    tasks.length
      ? tasks
          .slice(0, 3)
          .map((t) => taskRow(t, { withinMatter: true }))
          .join('')
      : compactEmpty('Невиконаних завдань немає.')
  }${tasks.length > 3 ? `<div class="panel-tail">${button('Усі завдання · ' + tasks.length, 'detail-tab', 'data-value="tasks"', 'link')}</div>` : ''}</section></div></div><aside class="case-aside" aria-label="Розрахунки та клієнти справи">${m.canFinance ? matterFinance.summary(m) : `<p class="access-caption">${icon('lock')}Розрахунки й договір доступні команді справи.</p>`}<section class="panel case-clients"><div class="panel-title"><h3>${m.clientIds.length === 1 ? 'Клієнт' : 'Клієнти'}</h3></div>${m.clientIds
    .map((id) => {
      const c = client(id);
      return `<div class="record-contact"><button class="table-link" data-action="open-client" data-id="${id}">${esc(c?.name || 'Клієнт недоступний')}</button><div>${c?.phone ? contactValueList(c, 'clients') : 'Телефон не зазначено'}</div>${c?.email ? `<div>${contactValueList(c, 'clients', 'email')}</div>` : ''}${c?.taxId ? `<div class="case-client-tax">Ідентифікатор ${esc(c.taxId)}</div>` : ''}</div>`;
    })
    .join('')}</section></aside></div>`;
}
function caseAgendaRow(e, { fullDate = false } = {}) {
  const hearing = e.type === 'hearing',
    court = courtLabel(e),
    facts = hearing
      ? [userName(e.advocateId), e.restricted ? '' : e.location].filter(Boolean)
      : [e.room, e.participants, e.creatorId ? 'Запланував ' + userName(e.creatorId) : ''].filter(
          Boolean,
        );
  return `<div class="case-event-row${e.automatic ? ' dsa-hearing' : ''}" data-event-id="${esc(e.id)}"><div class="case-event-when"><strong>${calendarDateLabel(e.start, fullDate ? undefined : { day: 'numeric', month: 'short' })}</strong><span>${calendarTime(e.start)}–${calendarTime(e.end)}${e.end && kyivDay(calendarEventInstant(e.end)) !== kyivDay(calendarEventInstant(e.start)) ? ' · ' + calendarDateLabel(e.end) : ''}</span></div><div class="case-event-content"><button class="table-link" data-action="event-detail" data-table="${hearing ? 'hearings' : 'meetings'}" data-id="${esc(e.id)}">${esc(e.automatic ? 'Засідання · ДСА' : hearing ? 'Засідання' : e.title || 'Офісна зустріч')}</button><div class="case-event-facts">${esc(facts.join(' · '))}</div>${hearing && court ? `<div class="case-event-court">${esc(court)}</div>` : ''}</div>${ib('chevron', 'event-detail', `data-table="${hearing ? 'hearings' : 'meetings'}" data-id="${esc(e.id)}"`, 'Відкрити подію')}</div>`;
}

function teamJoinPanel(m) {
  if (!m.canFinance && isLeader())
    return `<div class="restricted-note" style="margin-bottom:20px">${icon('lock')}<span style="flex:1">Для доступу до фінансів потрібна участь у команді та підтвердження чинного учасника.</span>${m.joinRequests?.includes(S.actor.id) ? badge('Запит очікує підтвердження', 'amber') : button('Запросити участь', 'request-join', `data-id="${m.id}"`)}</div>`;
  if (m.canFinance && m.joinRequests?.length)
    return `<div class="panel" style="margin-bottom:20px"><div class="panel-title"><h3>Запити на участь у справі</h3></div>${m.joinRequests.map((id) => `<div class="team-person"><span class="avatar">${esc(S.users.find((u) => u.id === id)?.initials || 'К')}</span><div class="person-detail">${esc(userName(id))}<div class="person-role">Після підтвердження отримає доступ до фінансів цієї справи.</div></div>${button('Відхилити', 'reject-join', `data-id="${m.id}" data-user="${id}"`)}${button('Підтвердити участь', 'confirm-join', `data-id="${m.id}" data-user="${id}"`, 'primary')}</div>`).join('')}</div>`;
  return '';
}
function contractFileField(name, value) {
  return `<div class="field full"><label for="field-${name}">HTTPS-посилання на договір</label><div class="actions"><input id="field-${name}" name="${name}" value="${esc(value || '')}" style="flex:1">${button(icon('folder') + 'Вставити посилання', 'pick-contract', `data-field="${name}"`)}</div><span class="hint">CRM зберігає посилання. Доступ до файла налаштуйте в його сховищі.</span></div>`;
}
function clientContractFields(c) {
  return (
    '<div class="form-section">Рамковий договір клієнта</div>' +
    inputField('frameworkContract', 'Номер / назва договору', c.frameworkContract) +
    inputField('frameworkContractDate', 'Дата підписання', c.frameworkContractDate, 'date') +
    contractFileField('frameworkContractPath', c.frameworkContractPath)
  );
}
function matterContractFields(m) {
  return (
    '<div class="form-section">Договір по справі</div>' +
    selectField(
      'contractMode',
      'Договір',
      [
        ['none', 'Ще не зазначено'],
        ['client', 'Рамковий договір клієнта'],
        ['matter', 'Окремий договір по справі'],
      ],
      m.contractMode || (m.contract ? 'matter' : 'none'),
      true,
    ) +
    selectField(
      'contractClientId',
      'Клієнт рамкового договору',
      S.clients.map((c) => [c.id, c.name]),
      m.contractClientId || m.clientIds?.[0] || '',
      true,
      'Рамковий договір додається в картці клієнта; у справі зберігається посилання на нього.',
    ) +
    inputField('contract', 'Номер договору', m.contract) +
    inputField('contractDate', 'Дата підписання', m.contractDate, 'date') +
    contractFileField('contractPath', m.contractPath)
  );
}
function clientContractPanel(c) {
  if (!c.canContract) return '';
  const added = c.frameworkContract || c.frameworkContractDate || c.frameworkContractPath;
  return `<div class="panel"><div class="panel-title"><h3>Рамковий договір</h3>${c.canEdit ? button(added ? 'Редагувати' : '+ Додати', 'edit', `data-table="clients" data-id="${c.id}"`, 'link') : ''}</div>${added ? `<div class="panel-body"><dl class="definition"><dt>Номер / назва</dt><dd>${esc(c.frameworkContract || 'Без номера')}</dd><dt>Підписано</dt><dd>${dateLabel(c.frameworkContractDate)}</dd></dl>${c.frameworkContractPath ? button(icon('folder') + 'Відкрити договір', 'open-link', `data-table="clientContracts" data-id="${c.id}"`) : ''}</div>` : compactEmpty('Рамковий договір ще не додано.')}</div>`;
}
function recordFolderButton(record, table) {
  const folders = record.folders || [],
    attrs = `data-table="${table}" data-id="${record.id}"`;
  if (!folders.length)
    return record.canEdit
      ? button(
          icon('folder') + 'Папка',
          'pick-folder',
          `${attrs} title="Прив’язати папку за посиланням" aria-label="Прив’язати папку за посиланням"`,
          'record-folder-button',
        )
      : '';
  const first = folders[0];
  return `<div class="record-folder-actions" role="group" aria-label="Папка та її налаштування">${button(icon('folder') + 'Папка', 'open-link', `${attrs} data-folder="${first.id}" title="${esc('Відкрити папку: ' + first.name)}"`, 'record-folder-button')}${record.canEdit || folders.length > 1 ? ib('down', 'folder-options', attrs, 'Папки: вибір і налаштування') : ''}</div>`;
}
function recordFolderOptions(table, id) {
  const record = (table === 'clients' ? S.clients : S.matters).find((x) => x.id === id);
  if (!record) return;
  const attrs = `data-table="${table}" data-id="${id}"`;
  showModal(
    table === 'clients' ? 'Папка клієнта' : 'Папка справи',
    `<div class="record-folder-list">${(record.folders || []).map((f) => `<div class="folder-row">${icon('folder')}<div class="folder-info"><button class="table-link" data-action="open-link" ${attrs} data-folder="${f.id}">${esc(f.name)}</button><div class="folder-path">${esc(f.path)}</div></div>${record.canEdit ? `<div class="actions">${button('Змінити', 'pick-folder', `${attrs} data-folder="${f.id}"`, 'link')}${ib('close', 'remove-folder', `${attrs} data-folder="${f.id}"`, 'Відв’язати папку')}</div>` : ''}</div>`).join('')}</div>`,
    button('Закрити', 'close-modal'),
  );
}
function taskScopeNavigation() {
  const lawyers = matterTeamLawyers(S).filter((u) => u.id !== S.actor.id),
    leader = S.actor.role === 'leader' || isLeader();
  const choices = leader
    ? [['mine', 'Мої'], ['team', 'Команда'], ...lawyers.map((u) => [u.id, u.label])]
    : [
        ['mine', 'Мої'],
        ['all', 'Усі доступні'],
      ];
  return `<div class="task-scope-switch" role="group" aria-label="Чиї завдання показувати">${choices.map(([id, label]) => `<button type="button" data-action="task-scope" data-scope="${esc(id)}" aria-pressed="${taskScope === id}" class="${taskScope === id ? 'active' : ''}">${esc(label)}</button>`).join('')}</div>`;
}
function taskListRows(status = tab) {
  const today = dashboardDay(),
    now = Date.now();
  const rows = tasksForScope(S, taskScope).filter(
    (t) =>
      (status === 'all' || (status === 'open' ? t.status !== 'Виконано' : t.status === 'Виконано')) &&
      inTaskFilter(t, status === 'open' ? taskWindow : '', today, now),
  );
  return filterRows(rows, (t) => {
    const m = matter(t.matterId);
    return [t.title, userName(t.assigneeId), m?.title, m?.number, m ? searchCourts(m) : ''].join(' ');
  });
}
function tasksView() {
  return taskWorkspace({
    state: S,
    tab,
    esc,
    icon,
    ib,
    button,
    scopeSwitch: taskScopeNavigation(),
    scopeRows: tasksForScope(S, taskScope),
    query,
    filter: taskWindow,
    today: dashboardDay(),
    rows: taskListRows(),
    pageRows,
    footer,
    matter,
    userName,
    dateLabel,
    priorityBadge: taskPriorityBadge,
    sortable,
    completedTools: completedTaskTools,
    selection: completedTaskSelection,
  });
}
function financePanel(m) {
  return matterFinance.panel(m) + calculationsUI.allocationPanel(m);
}
function timePanel(rows, matterId = '') {
  return `<div class="panel">${matterId ? `<div class="panel-title"><h3>Робота у справі</h3>${button(icon('plus') + 'Запис роботи', 'new-time', `data-matter="${matterId}"`, 'primary')}</div>` : searchToolbar('Знайти запис роботи…')}${
    rows.length
      ? `<table><thead><tr><th>Дата</th><th>Послуга</th><th>Справа</th><th>Виконавець</th><th class="right">Години</th><th class="right">Сума</th><th></th></tr></thead><tbody>${pageRows(
          rows,
        )
          .map(
            (t) =>
              `<tr><td>${dateLabel(t.date)}</td><td>${esc(t.description)}</td><td>${esc(matter(t.matterId)?.number)}</td><td>${esc(userName(t.userId))}</td><td class="right num">${t.hours}</td><td class="right num">${money(t.hours * t.rate, matter(t.matterId)?.currency)}</td><td>${ib('edit', 'edit', `data-table="timeEntries" data-id="${t.id}"`, 'Редагувати запис')}</td></tr>`,
          )
          .join('')}</tbody></table>${footer(rows.length)}`
      : compactEmpty(
          'Записуйте виконані послуги: дату, виконавця, витрачений час і ставку. Ці записи можна включити в рахунок або акт.',
        )
  }</div>`;
}
function contactsView() {
  let rows = S.contacts.filter((c) => tab === 'all' || c.visibility === tab);
  rows = filterRows(
    rows,
    (c) =>
      [
        c.name,
        c.category,
        c.organization,
        c.position,
        c.phone,
        formatPhoneList(c.phone),
        c.email,
        c.address,
        c.notes,
      ].join(' '),
    (c, q) => phoneSearchMatches(c.phone, q),
  );
  return (
    head('Контакти', '', headerActions('Додати контакт', 'new-contact')) +
    `<div class="tabs">${[['all', 'Усі'], ['shared', 'Спільні'], ...(S.actor.role !== 'reception' ? [['private', 'Особисті']] : [])].map(([id, label]) => `<button data-action="tab" data-value="${id}" class="${tab === id ? 'active' : ''}">${label}</button>`).join('')}</div><section class="panel">${''}${searchToolbar('Знайти ім’я, суд, посаду або телефон…')}${
      rows.length
        ? `<div class="contacts-table-wrap"><table class="contacts-table"><colgroup><col class="contact-col-name"><col class="contact-col-role"><col class="contact-col-org"><col class="contact-col-phone"><col class="contact-col-email"><col class="contact-col-visibility"><col class="contact-col-actions"></colgroup><thead><tr><th>Контакт</th><th>Категорія / посада</th><th>Організація</th><th>Телефон</th><th>Електронна пошта</th><th>Видимість</th><th></th></tr></thead><tbody>${pageRows(
            rows,
          )
            .map(
              (c) =>
                `<tr><td><button class="table-link contact-name" title="${esc(c.name)}" data-action="contact-detail" data-id="${c.id}">${esc(c.name)}</button></td><td>${esc(c.category)}${c.position ? `<div class="cell-sub">${esc(c.position)}</div>` : ''}</td><td>${esc(c.organization || '—')}</td><td>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients')}</td><td>${contactValueList(c, route === 'contacts' ? 'contacts' : 'clients', 'email')}</td><td>${badge(c.visibility === 'private' ? 'Лише для мене' : 'Спільний', c.visibility === 'private' ? '' : 'blue')}</td><td>${c.canEdit ? ib('edit', 'edit', `data-table="contacts" data-id="${c.id}"`, 'Редагувати контакт') : ''}</td></tr>`,
            )
            .join('')}</tbody></table></div>${footer(rows.length)}`
        : empty(
            'Контактів не знайдено',
            '',
            S.actor.role === 'reception' ? '' : 'new-contact',
            'Додати контакт',
            'clients',
          )
    }</section>`
  );
}
function contactDetail(id) {
  const c = S.contacts.find((c) => c.id === id);
  if (!c) return;
  showModal(
    c.name,
    `<dl class="definition"><dt>Категорія</dt><dd>${esc(c.category || '—')}</dd><dt>Посада</dt><dd>${esc(c.position || '—')}</dd><dt>Організація</dt><dd>${esc(c.organization || '—')}</dd><dt>Телефон</dt><dd>${contactValueList(c, 'contacts')}</dd><dt>Пошта</dt><dd>${contactValueList(c, 'contacts', 'email')}</dd><dt>Адреса</dt><dd>${esc(c.address || '—')}</dd><dt>Видимість</dt><dd>${c.visibility === 'private' ? 'Лише для мене' : 'Спільний контакт'}</dd><dt>Додав</dt><dd>${esc(userName(c.creatorId))}</dd></dl>${c.notes ? `<p class="note-content">${esc(c.notes)}</p>` : ''}`,
    button('Закрити', 'close-modal') +
      (c.canEdit
        ? button('Редагувати', 'edit', `data-table="contacts" data-id="${c.id}"`, 'primary')
        : ''),
  );
}
function billingTemplates() {
  showModal(
    'Отримувачі та шаблони',
    `<div class="billing-entities">${S.entities.map((e) => `<div class="team-person"><span class="avatar large">${icon('building')}</span><div class="person-detail"><div class="person-name">${esc(e.name)}</div><div class="person-role">${esc(e.bankName || '')}${e.bankName ? ' · ' : ''}${esc(e.iban || 'IBAN не заповнено')}</div><div class="person-role">${esc(e.invoiceTemplate || 'Рахунок')} · ${esc(e.actTemplate || 'Акт')}</div></div>${isLeader() ? button('Реквізити й шаблони', 'edit', `data-table="entities" data-id="${e.id}"`) : ''}</div>`).join('')}</div>`,
    button('Закрити', 'close-modal') +
      (isLeader() ? button(icon('plus') + 'Додати отримувача', 'new-entity', '', 'primary') : ''),
    'wide',
  );
}
function billsView() {
  const section = ['internal', 'documents'].includes(tab) ? tab : 'all',
    documents = section === 'documents';
  const actions = documents
    ? button('Отримувачі та шаблони', 'billing-templates') + headerActions('Рахунок і акт', 'new-bill')
    : section === 'internal'
      ? button(icon('plus') + 'Домовленість', 'calculation-allocation', '', 'primary')
      : headerActions('Записати оплату', 'new-payment');
  const navigation = `<div class="tabs calculation-main-tabs">${[
    ['all', 'Оплати клієнтів'],
    ['internal', 'Взаєморозрахунки'],
    ['documents', 'Рахунки й акти'],
  ]
    .map(
      ([id, label]) =>
        `<button data-action="tab" data-value="${id}" class="${section === id ? 'active' : ''}">${label}</button>`,
    )
    .join('')}</div>`;
  let content;
  if (documents) {
    let rows = S.bills.filter(
      (b) => calculationsUI.kind() === 'all' || b.kind === calculationsUI.kind(),
    );
    rows = filterRows(rows, (b) =>
      [b.number, b.status, matter(b.matterId)?.title, client(b.clientId)?.name].join(' '),
    );
    content = calculationsUI.documentTabs() + billsPanel(rows);
  } else
    content =
      (section === 'internal' ? calculationsUI.internal() : calculationsUI.overview()) +
      calculationsUI.detailPanel();
  return (
    head('Розрахунки', 'Оплати клієнтів, частки й фактичні виплати', actions) + navigation + content
  );
}
function billsPanel(rows, matterId = '') {
  return `<div class="panel">${matterId ? `<div class="panel-title"><h3>Рахунки й акти справи</h3>${button(icon('plus') + 'Документ', 'new-bill', `data-matter="${matterId}"`, 'primary')}</div>` : searchToolbar('Знайти документ…')}${
    rows.length
      ? `<table><thead><tr><th>Документ</th><th>Дата</th><th>Виконавець</th><th>Справа / платник</th><th>Стан</th><th class="right">Сума</th><th></th></tr></thead><tbody>${pageRows(
          rows,
        )
          .map(
            (b) =>
              `<tr><td><button class="table-link" data-action="bill-detail" data-id="${b.id}">${b.kind === 'act' ? 'Акт' : 'Рахунок'} ${esc(b.number || '· чернетка')}</button>${S.bills.some((x) => x.id === b.pairedBillId) ? `<div class="cell-sub"><button class="table-link paired-document" data-action="bill-detail" data-id="${b.pairedBillId}">${b.kind === 'act' ? 'Пов’язаний рахунок' : 'Пов’язаний акт'}</button></div>` : ''}</td><td>${dateLabel(b.date)}</td><td>${esc(b.frozen?.entity.name || S.entities.find((e) => e.id === b.entityId)?.name)}</td><td>${esc(matter(b.matterId)?.number)}<div class="cell-sub">${esc(client(b.clientId)?.name)}</div></td><td>${badge(b.status, b.status === 'Затверджено' ? 'green' : 'amber')}</td><td class="right num">${money(b.total, b.currency)}</td><td><div class="actions">${b.canDelete ? ib('trash', 'bill-remove', `data-id="${b.id}"`, b.status === 'Затверджено' ? 'Видалити затверджений документ' : 'Видалити чернетку') : ''}${ib('chevron', 'bill-detail', `data-id="${b.id}"`, 'Відкрити документ')}</div></td></tr>`,
          )
          .join('')}</tbody></table>${footer(rows.length)}`
      : empty(
          'Документів ще немає',
          'Виберіть справу й сформуйте рахунок та акт.',
          'new-bill',
          'Новий документ',
          'bill',
        )
  }</div>`;
}
function calendarRecords() {
  if (route === 'meetings')
    return S.meetings
      .filter((e) => e.start && e.end)
      .filter((e) => calendarRoom === 'all' || e.room === calendarRoom);
  if (calendarAdvocate === 'team' && S.actor.role !== 'reception') return teamHearings();
  return S.hearings.filter(
    (e) =>
      calendarAdvocate === 'all' ||
      e.advocateId === calendarAdvocate ||
      (e.byCase &&
        e.advocateId === 'unassigned' &&
        matter(e.matterId)?.memberIds.includes(calendarAdvocate)),
  );
}
function courtLabel(e) {
  return e.court || (!e.restricted ? matter(e.matterId)?.court : '') || '';
}
function courtSource() {
  const sync = S.courtSchedule;
  if (!sync) return '';
  const stale = sync.failed || (sync.sourceDate && Date.now() - sync.sourceDate > 36 * 3600000);
  const label = sync.sourceDate
    ? 'ДСА · ' +
      calendarDateLabel(new Date(sync.sourceDate).toISOString(), { day: 'numeric', month: 'short' })
    : 'ДСА';
  return (
    '<button class="court-source' +
    (stale ? ' stale' : '') +
    '" data-action="court-source" title="Відкрити офіційний список справ ДСА України"><i></i>' +
    esc(label) +
    ' · ' +
    (stale ? 'перевірте розклад' : 'автоматично') +
    '</button>'
  );
}
function courtFields(e) {
  return (
    '<dt>Джерело</dt><dd><button class="table-link" data-action="court-source">ДСА України</button> · автоматично</dd>' +
    (e.byCase
      ? '<dt>Збіг</dt><dd>Номер справи й суд' +
        (e.fromTeam && e.advocateId !== 'unassigned' ? '. Адвоката визначено за карткою CRM.' : '') +
        '</dd>'
      : '') +
    (e.courtNumber ? '<dt>Судовий номер</dt><dd>' + esc(e.courtNumber) + '</dd>' : '') +
    (e.judge ? '<dt>Склад суду</dt><dd>' + esc(e.judge) + '</dd>' : '')
  );
}
function calendarName(e, office) {
  if (e.automatic)
    return (
      'ДСА · ' + (matter(e.matterId)?.title || (e.courtNumber ? '№ ' + e.courtNumber : 'Засідання'))
    );
  return office
    ? e.restricted
      ? 'Офісна зустріч'
      : e.title || 'Офісна зустріч'
    : e.restricted
      ? 'Засідання' + (courtLabel(e) ? ' · ' + courtLabel(e) : '')
      : matter(e.matterId)?.title || 'Засідання';
}
function calendarTone(e, office) {
  if (e.automatic) return 'dsa-hearing';
  return office
    ? 'room-' + Math.max(0, S.settings.rooms.indexOf(e.room))
    : 'advocate-' +
        Math.max(
          0,
          S.users.filter((u) => u.role === 'leader').findIndex((u) => u.id === e.advocateId),
        );
}
function calendarProfile() {
  const fallback =
    S.actor.role === 'leader' ? S.actor.id : S.actor.role === 'reception' ? 'all' : 'team';
  if (calendarProfileId !== S.actor.id) {
    calendarProfileId = S.actor.id;
    calendarAdvocate = S.calendarPreferences?.hearings || fallback;
    calendarRoom = S.calendarPreferences?.meetings || 'all';
  }
  if (
    !['team', 'all'].includes(calendarAdvocate) &&
    !S.users.some((u) => u.role === 'leader' && u.id === calendarAdvocate)
  )
    calendarAdvocate = fallback;
  if (calendarRoom !== 'all' && !S.settings.rooms.includes(calendarRoom)) calendarRoom = 'all';
}
async function chooseCalendarFilter(section, value) {
  if (!S || route !== section) return;
  const actor = S.actor.id;
  if (section === 'meetings') calendarRoom = value;
  else calendarAdvocate = value;
  calendarEventId = null;
  S.calendarPreferences = { ...S.calendarPreferences, [section]: value };
  refreshWorkspace();
  try {
    await api('saveCalendarPreference', { section, value });
  } catch (err) {
    if (S?.actor.id === actor) toast('Не вдалося зберегти вибір календаря. ' + err.message, true);
  }
}
function selectCalendarNotification(id) {
  roseGlasses.reset();
  if (!['hearings', 'meetings'].includes(route) || !moduleAllowed(route)) return false;
  const event = S[route]?.find((row) => row.id === id && row.start && row.end);
  if (!event || !Number.isFinite(calendarEventInstant(event.start))) return false;
  calendarProfile();
  const office = route === 'meetings';
  if (!calendarRecords().some((row) => row.id === id)) {
    if (office) calendarRoom = S.settings.rooms.includes(event.room) ? event.room : 'all';
    else
      calendarAdvocate = S.users.some((user) => user.id === event.advocateId && user.role === 'leader')
        ? event.advocateId
        : 'all';
  }
  calendarDay = kyivDay(calendarEventInstant(event.start));
  calendarMode = 'day';
  calendarEventId = event.id;
  calendarInspectorOpen = true;
  const [hour, minute] = calendarTime(event.start).split(':').map(Number);
  calendarScrollStartMinute = calendarDayRange(office).startMinute;
  calendarScroll = Math.max(
    0,
    ((hour * 60 + minute - calendarScrollStartMinute) / 60) * HOUR_HEIGHT - HOUR_HEIGHT,
  );
  return true;
}
function calendarView() {
  calendarProfile();
  // Only the displayed grid is empty. Notifications and scheduling keep the actual records.
  const office = route === 'meetings',
    canWear = !office && S.actor.role !== 'reception';
  const rose = canWear && roseGlasses.active(S.actor.id);
  const all = calendarRecords(),
    records = rose ? [] : all;
  const chosen = all.find((e) => e.id === calendarEventId);
  if (!chosen) calendarEventId = null;
  else if (!daySegments([chosen], calendarDay).length)
    calendarDay = kyivDay(calendarEventInstant(chosen.start));
  const start =
    calendarMode === 'week'
      ? shiftDate(calendarDay, -((civilDate(calendarDay).getUTCDay() + 6) % 7))
      : calendarDay;
  const short = { day: 'numeric', month: 'short' };
  const title =
    calendarMode === 'month'
      ? calendarDateLabel(calendarDay, { month: 'long', year: 'numeric' })
      : calendarMode === 'day'
        ? calendarDateLabel(calendarDay, {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })
        : `${calendarDateLabel(start, short)} — ${calendarDateLabel(shiftDate(start, 6), short)}`;
  const modes = [
    ['day', 'День'],
    ['week', 'Тиждень'],
    ['month', 'Місяць'],
  ];
  const filters = office
    ? [['all', 'Усі приміщення'], ...S.settings.rooms.map((x) => [x, x])]
    : [
        ['all', 'Усі адвокати'],
        ...(S.actor.role !== 'reception' ? [['team', 'Засідання моєї команди']] : []),
        ...S.users
          .filter((u) => u.role === 'leader' && (u.active || u.id === calendarAdvocate))
          .map((u) => [u.id, u.name]),
      ];
  const filter = office ? calendarRoom : calendarAdvocate;
  return (
    head(
      office ? 'Офісні зустрічі' : 'Засідання',
      'Час за Києвом',
      (canWear ? roseGlasses.control(S.actor.id) : '') +
        (!office ? courtSource() : '') +
        calendarCreateAction(office, calendarDay),
      canWear ? 'rose-head' : '',
    ) +
    (office ? unscheduledMeetings() : '') +
    `<section class="panel calendar-panel"><div class="toolbar calendar-toolbar"><div class="calendar-controls">${button('Сьогодні', 'calendar-today')}${ib('arrow', 'calendar-prev', '', 'Попередній період')}${ib('chevron', 'calendar-next', '', 'Наступний період')}<span class="calendar-title">${esc(title)}</span></div><div class="calendar-tools">${!office ? `<select id="calendar-filter" aria-label="Фільтр адвокатів">${filters.map(([id, label]) => `<option value="${esc(id)}" ${id === filter ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>` : ''}<div class="segmented calendar-mode-switch" aria-label="Період календаря">${modes.map(([v, l]) => `<button data-action="calendar-mode" data-mode="${v}" class="${v === calendarMode ? 'active' : ''}" aria-pressed="${v === calendarMode}">${l}</button>`).join('')}</div>${office ? `<div class="segmented room-switch" aria-label="Приміщення">${[['all', 'Усі'], ...S.settings.rooms.map((room) => [room, room])].map(([id, label]) => `<button data-action="calendar-room" data-room="${esc(id)}" class="${calendarRoom === id ? 'active' : ''}">${esc(label)}</button>`).join('')}</div>` : ''}${rose ? '' : button(icon('list') + (calendarInspectorOpen ? 'Приховати деталі' : 'Деталі'), 'calendar-inspector-toggle', `aria-controls="calendar-details" aria-expanded="${calendarInspectorOpen}"`, 'calendar-list-toggle')}</div></div><div class="calendar-shell ${rose ? 'rose-active' : calendarInspectorOpen ? 'inspector-open' : ''}"><div class="calendar-canvas">${calendarMode === 'month' ? monthCalendar(calendarDay, records) : timeCalendar(start, records, office, rose)}</div>${rose ? roseGlasses.scene() : calendarInspector(records, office)}</div></section>`
  );
}
function unscheduledMeetings() {
  const rows = S.meetings.filter((e) => !e.start && (calendarRoom === 'all' || calendarRoom === e.room));
  return rows.length
    ? `<details class="panel unscheduled-meetings"><summary>Без дати · ${rows.length}</summary><div>${rows.map((e) => `<div class="unscheduled-row"><strong>${esc(e.title || 'Зустріч')}</strong><span>${esc(e.participants)} · ${esc(e.room)}</span>${button(e.canEdit ? 'Призначити час' : 'Переглянути', e.canEdit ? 'edit' : 'event-detail', `data-table="meetings" data-id="${e.id}"`)}</div>`).join('')}</div></details>`
    : '';
}
function calendarCreateAction(office, day, inside = false) {
  if (S.actor.role === 'reception' || !moduleAllowed(office ? 'meetings' : 'hearings')) return '';
  const label = inside ? 'Додати на цей день' : office ? 'Нова зустріч' : 'Нове засідання';
  const action = inside ? 'new-calendar' : office ? 'new-meeting' : 'new-hearing';
  return button(
    icon('plus') + label,
    action,
    `data-date="${esc(day)}" title="${esc(calendarDateLabel(day))}"`,
    inside ? 'link' : 'primary',
  );
}
function calendarInspector(records, office) {
  const day = calendarDay,
    events = daySegments(records, day),
    e = records.find((e) => e.id === calendarEventId);
  const title = calendarDateLabel(day, { weekday: 'long', day: 'numeric', month: 'long' });
  const top = `<div class="inspector-header"><h3 tabindex="-1">${esc(title)}</h3></div>`;
  if (!e)
    return `<aside id="calendar-details" class="calendar-inspector" aria-label="Події та деталі дня">${top}<div class="inspector-body"><div class="inspector-count">${events.length} ${{ one: 'подія', few: 'події', many: 'подій' }[new Intl.PluralRules('uk').select(events.length)] || 'подій'} ${filterLabel(office)}${calendarCreateAction(office, day, true)}</div>${events.length ? events.map((e) => `<button class="day-event-row ${calendarTone(e, office)}" data-action="calendar-event" data-id="${e.id}" data-date="${day}"><span class="day-event-time">${e.continuesBefore ? '← ' : ''}${calendarTime(e.start)}–${calendarTime(e.end)}${e.continuesAfter ? ' →' : ''}</span><strong>${esc(calendarName(e, office))}</strong><span>${esc(office ? e.room : userName(e.advocateId))}</span></button>`).join('') : compactEmpty('На цей день подій немає.')}</div></aside>`;
  const m = !e.restricted ? matter(e.matterId) : null;
  const fields = office
    ? `<dt>Приміщення</dt><dd>${esc(e.room)}</dd><dt>Учасники</dt><dd>${esc(e.participants)}</dd><dt>Запланував</dt><dd>${esc(userName(e.creatorId))}</dd>`
    : `<dt>У суді</dt><dd>${esc(userName(e.advocateId))}</dd>${Object.hasOwn(e, 'court') || !e.restricted ? `<dt>Суд</dt><dd>${esc(courtLabel(e) || '—')}</dd>` : ''}${!e.restricted ? `<dt>Формат / зал</dt><dd>${esc(e.location || '—')}</dd>${!e.automatic && (e.courtNumber || m?.courtNumber) ? `<dt>Судовий номер</dt><dd>${esc(e.courtNumber || m.courtNumber)}</dd>` : ''}${!e.automatic && hearingLink(m, e)?.judge ? `<dt>Суддя</dt><dd>${esc(hearingLink(m, e).judge)}</dd>` : ''}` : ''}`;
  return `<aside id="calendar-details" class="calendar-inspector" aria-label="Події та деталі дня">${top}<div class="inspector-body">${button('← Усі події дня · ' + events.length, 'calendar-day-list', '', 'link')}<div class="inspector-event-title" tabindex="-1">${esc(calendarName(e, office))}</div><div class="inspector-event-time">${calendarTime(e.start)}–${calendarTime(e.end)}</div><dl class="definition inspector-definition"><dt>Початок</dt><dd>${calendarDateLabel(e.start)} · ${calendarTime(e.start)}</dd><dt>${e.automatic ? 'Орієнтовно до' : 'Завершення'}</dt><dd>${calendarDateLabel(e.end)} · ${calendarTime(e.end)}</dd>${fields}${e.automatic ? courtFields(e) : ''}${m ? `<dt>Справа</dt><dd><button class="table-link" data-action="open-matter" data-id="${m.id}">${esc(m.number)} · ${esc(m.title)}</button></dd>${m.clientIds.length ? `<dt>Клієнт</dt><dd>${esc(m.clientIds.map((id) => client(id)?.name).join(', '))}</dd>` : ''}` : ''}</dl>${e.notes ? `<div class="section-label">Нотатка</div><p class="note-content">${esc(e.notes)}</p>` : ''}<div class="actions inspector-actions">${e.canEdit ? button(icon('edit') + 'Редагувати', 'edit', `data-table="${office ? 'meetings' : 'hearings'}" data-id="${e.id}"`) : ''}${(office ? e.canEdit : e.canDelete) ? button(icon('trash') + 'Видалити', 'remove', `data-table="${office ? 'meetings' : 'hearings'}" data-id="${e.id}"`, 'danger') : ''}</div></div></aside>`;
}
function filterLabel(office) {
  const value = office ? calendarRoom : calendarAdvocate;
  return value === 'all'
    ? ''
    : value === 'team'
      ? '· моєї команди'
      : '· ' + esc(office ? value : userName(value));
}
function timedEvent(e, office, day) {
  const top = ((e.startMinute - calendarDayRange(office).startMinute) / 60) * HOUR_HEIGHT,
    height = Math.max(MIN_EVENT_HEIGHT, ((e.endMinute - e.startMinute) / 60) * HOUR_HEIGHT) - 2;
  const compact = height < 44,
    small = height < 26;
  const text = e.automatic
    ? calendarName(e, false)
    : office
      ? e.restricted
        ? e.room
        : e.title || e.room
      : e.restricted
        ? courtLabel(e) || userName(e.advocateId)
        : matter(e.matterId)?.number + ' · ' + matter(e.matterId)?.title;
  const full = `${calendarDateLabel(e.start)} ${calendarTime(e.start)}–${calendarTime(e.end)} · ${calendarName(e, office)} · ${office ? e.room : userName(e.advocateId)}`;
  return `<button class="calendar-event timed-event ${calendarTone(e, office)} ${compact ? 'compact-event' : ''} ${small ? 'tiny-event' : ''} ${calendarEventId === e.id ? 'selected-event' : ''}" style="top:${top}px;height:${height}px;left:calc(${(e.lane / e.lanes) * 100}% + 2px);width:calc(${100 / e.lanes}% - 4px)" data-action="calendar-event" data-id="${e.id}" data-date="${day}" title="${esc(full)}" aria-label="${esc(full)}"><span class="event-time">${e.continuesBefore ? '← ' : ''}${calendarTime(e.start)}${small || calendarMode === 'week' ? '' : '–' + calendarTime(e.end)}${small && e.lanes === 1 ? ' · ' + esc(office ? e.room : e.restricted ? S.users.find((u) => u.id === e.advocateId)?.initials || 'А' : matter(e.matterId)?.number || '') : ''}${e.continuesAfter ? ' →' : ''}</span><strong>${esc(text)}</strong>${!compact ? `<span class="event-resource">${esc(office ? e.room : userName(e.advocateId))}</span>` : ''}</button>`;
}
function timeCalendar(start, records, office, rose = false) {
  const resourceView = calendarMode === 'day',
    days = calendarMode === 'week' ? 7 : 1,
    range = calendarDayRange(office),
    height = ((range.endMinute - range.startMinute) / 60) * HOUR_HEIGHT + MIN_EVENT_HEIGHT;
  const advocates = S.users.filter((u) => u.role === 'leader');
  const resources = office
    ? S.settings.rooms.filter((x) => calendarRoom === 'all' || calendarRoom === x)
    : advocates
        .filter((u) => (!['all', 'team'].includes(calendarAdvocate) ? u.id === calendarAdvocate : true))
        .map((u) => u.id);
  if (!office && records.some((e) => e.advocateId === 'unassigned' && daySegments([e], start).length))
    resources.push('unassigned');
  const cols = resourceView
    ? resources.map((id) => ({ day: start, resource: id, label: office ? id : userName(id) }))
    : Array.from({ length: days }, (_, i) => ({ day: shiftDate(start, i) }));
  const outside = office
    ? []
    : [...new Set(cols.map((c) => c.day))]
        .map((day) => ({ day, count: outsideDaySegments(records, day, range).length }))
        .filter((x) => x.count);
  const outsideNotice = outside.length
    ? `<div class="calendar-outside-hours"><span>${icon('clock')}Поза сіткою 07–22</span>${outside.map((x) => button(calendarDateLabel(x.day) + ' · ' + x.count, 'calendar-focus-day', `data-date="${x.day}" title="Показати всі події дня, зокрема поза часовою сіткою"`, 'link')).join('')}</div>`
    : '';
  return `<div class="calendar-time-view">${outsideNotice}<div class="time-scroll" aria-label="Календар за часом"><div class="time-grid ${office && resourceView ? 'office-planner' : ''}" style="grid-template-columns:46px repeat(${cols.length},minmax(0,1fr));--hour-height:${HOUR_HEIGHT}px"><div class="time-head-spacer"></div>${cols
    .map((c) => {
      const count = daySegments(records, c.day).filter(
        (e) => !c.resource || (office ? e.room : e.advocateId) === c.resource,
      ).length;
      return resourceView
        ? `<button class="time-day-head resource-head" data-action="calendar-focus-day" data-date="${c.day}"><strong>${esc(c.label)}</strong><span>${rose ? 'Засідання приховано' : 'Подій: ' + count}</span></button>`
        : `<button class="time-day-head calendar-head ${c.day === today() ? 'today' : ''} ${c.day === calendarDay ? 'selected-day' : ''}" data-action="calendar-focus-day" data-date="${c.day}"><span class="weekday">${calendarDateLabel(c.day, { weekday: 'short' })}</span><strong>${Number(c.day.slice(-2))}</strong><span class="day-count">${count || '—'}</span></button>`;
    })
    .join(
      '',
    )}<div class="time-axis" style="height:${height}px">${Array.from({ length: (range.endMinute - range.startMinute) / 60 + (office ? 0 : 1) }, (_, i) => `<span style="top:${i * HOUR_HEIGHT}px">${String(i + range.startMinute / 60).padStart(2, '0')}:00</span>`).join('')}</div>${cols
    .map((c) => {
      const segments = visibleDaySegments(records, c.day, range).filter(
        (e) => !c.resource || (office ? e.room : e.advocateId) === c.resource,
      );
      const layout = positionDay(segments, resourceView ? 4 : 2);
      return `<div class="time-column ${c.day === calendarDay ? 'selected-day' : ''}" data-date="${c.day}" data-room="${office && c.resource ? esc(c.resource) : ''}" data-advocate="${!office && c.resource ? c.resource : ''}" style="height:${height}px">${layout.events.map((e) => timedEvent(e, office, c.day)).join('')}${layout.overflow.map((e) => `<button class="calendar-overflow" style="top:${((e.startMinute - range.startMinute) / 60) * HOUR_HEIGHT}px;height:${Math.max(MIN_EVENT_HEIGHT, ((e.displayEnd - e.startMinute) / 60) * HOUR_HEIGHT) - 2}px;left:calc(${(e.lane / e.lanes) * 100}% + 2px);width:calc(${100 / e.lanes}% - 4px)" data-action="calendar-overflow" data-date="${c.day}" title="Ще ${e.count} подій — відкрити повний список" aria-label="Ще ${e.count} подій — відкрити повний список"><strong>+${e.count}</strong></button>`).join('')}</div>`;
    })
    .join('')}</div></div></div>`;
}
function monthCalendar(day, records) {
  const first = day.slice(0, 8) + '01',
    gridStart = shiftDate(first, -((civilDate(first).getUTCDay() + 6) % 7));
  return `<div class="calendar-month fixed-month">${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд'].map((d) => `<div class="month-weekday">${d}</div>`).join('')}${Array.from(
    { length: 42 },
    (_, i) => {
      const ds = shiftDate(gridStart, i),
        events = daySegments(records, ds),
        office = route === 'meetings';
      return `<div class="month-day ${ds.slice(0, 7) !== day.slice(0, 7) ? 'outside' : ''} ${ds === calendarDay ? 'selected-day' : ''}"><button class="month-date ${ds === today() ? 'today' : ''}" data-action="calendar-focus-day" data-date="${ds}" aria-label="Події ${ds}" aria-pressed="${ds === calendarDay}">${Number(ds.slice(-2))}</button><div class="month-previews">${events
        .slice(0, 2)
        .map(
          (e) =>
            `<button class="month-chip ${calendarTone(e, office)}" data-action="calendar-event" data-id="${e.id}" data-date="${ds}" title="${esc(calendarName(e, office))}" aria-label="${esc(calendarTime(e.start) + ' · ' + calendarName(e, office))}">${calendarTime(e.start)}<span> · ${esc(office ? e.room : userName(e.advocateId))}</span></button>`,
        )
        .join(
          '',
        )}</div>${events.length ? `<button class="month-more" data-action="calendar-overflow" data-date="${ds}">${events.length > 2 ? 'Ще ' + (events.length - 2) + ' · ' : ''}Усі ${events.length}</button>` : ''}</div>`;
    },
  ).join('')}</div>`;
}
function wireCalendar() {
  const scroll = $('.time-scroll');
  if (scroll) {
    const range = calendarDayRange(route === 'meetings');
    calendarScroll = Math.max(
      0,
      calendarScroll + ((calendarScrollStartMinute - range.startMinute) / 60) * HOUR_HEIGHT,
    );
    calendarScrollStartMinute = range.startMinute;
    scroll.scrollTop = calendarScroll;
    scroll.scrollLeft = 0;
    scroll.addEventListener(
      'scroll',
      () => {
        calendarScroll = scroll.scrollTop;
      },
      { passive: true },
    );
  }
  $('#calendar-filter')?.addEventListener(
    'change',
    (e) => void chooseCalendarFilter(route, e.target.value),
  );
  if (S.actor.role === 'reception' || (route === 'hearings' && roseGlasses.active(S.actor.id))) return;
  document.querySelectorAll('.time-column').forEach((column) =>
    column.addEventListener('dblclick', (e) => {
      if (e.target.closest('button')) return;
      const range = calendarDayRange(route === 'meetings'),
        minute = Math.min(
          range.endMinute - 15,
          Math.max(
            range.startMinute,
            range.startMinute +
              Math.floor(((e.clientY - column.getBoundingClientRect().top) / HOUR_HEIGHT) * 4) * 15,
          ),
        );
      const time =
        String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
      const start = kyivTimestamp(column.dataset.date, time);
      calendarDay = column.dataset.date;
      openEditor(route, null, {
        start,
        ...(column.dataset.room ? { room: column.dataset.room } : {}),
        ...(column.dataset.advocate ? { advocateId: column.dataset.advocate } : {}),
      });
    }),
  );
}
const settingsGroups = [
  [
    'Особисте',
    [
      ['profile', 'Мій профіль'],
      ['links', 'Мої посилання'],
    ],
  ],
  [
    'Дані',
    [
      ['import', 'Імпорт CSV'],
      ['trash', 'Кошик'],
    ],
  ],
  ['Команда', [['users', 'Люди й доступи']]],
  [
    'Робота',
    [
      ['entities', 'Реквізити й шаблони'],
      ['stages', 'Робочий простір'],
      ['templates', 'Шаблони завдань'],
    ],
  ],
];
function canSettingsTab(id) {
  return (
    ['profile', 'links'].includes(id) ||
    (id === 'users' && S.permissions.canAddUsers) ||
    (['entities', 'stages', 'import'].includes(id) && isLeader()) ||
    (id === 'templates' && moduleAllowed('tasks')) ||
    (id === 'trash' && (moduleAllowed('tasks') || moduleAllowed('bills')))
  );
}
function personalSettings() {
  return `<section class="panel"><div class="panel-title"><h3>Мій профіль</h3>${S.localDemo ? '' : button('Вийти', 'sign-out')}</div><div class="panel-body"><dl class="definition"><dt>Ім’я</dt><dd>${esc(S.actor.name)}</dd><dt>Роль</dt><dd>${esc(roleLabel(S.actor.role))}</dd><dt>Код профілю</dt><dd>${esc(S.actor.id)}</dd><dt>Сховище</dt><dd>${esc(S.storageLabel)}</dd></dl></div></section>`;
}
function settingsView() {
  if (!canSettingsTab(settingsTab)) settingsTab = 'profile';
  return (
    head('Налаштування', '') +
    `<div class="settings-layout"><nav class="settings-nav" aria-label="Розділи налаштувань">${settingsGroups
      .map(([title, tabs]) => {
        const visible = tabs.filter(([id]) => canSettingsTab(id));
        return visible.length
          ? `<section class="settings-group"><h2 class="settings-group-label">${title}</h2>${visible.map(([id, label]) => `<button data-action="settings-tab" data-value="${id}" aria-current="${settingsTab === id ? 'page' : 'false'}" class="${settingsTab === id ? 'active' : ''}">${icon({ profile: 'clients', links: 'external', users: 'clients', entities: 'building', stages: 'matters', templates: 'tasks', backup: 'download', import: 'list', trash: 'trash', audit: 'clock' }[id])}<span>${label}</span></button>`).join('')}</section>`
          : '';
      })
      .join('')}</nav><div class="settings-content">${settingsContent()}</div></div>`
  );
}
function teamSettings() {
  return `<section class="panel"><div class="panel-title"><h3>Люди й доступи</h3>${button(icon('plus') + 'Додати людину', 'new-user', '', 'primary')}</div><div class="toolbar"><div class="list-search">${icon('search')}<input id="team-search" placeholder="Ім’я або електронна пошта" aria-label="Пошук людей"></div><select id="team-role-filter" aria-label="Роль працівника"><option value="all">Усі ролі</option>${['leader', 'lawyer', 'trainee', 'reception'].map((role) => `<option value="${role}">${roleLabel(role)}</option>`).join('')}</select></div><div class="team-directory">${S.users.map((u) => `<div class="team-person" data-team-name="${esc((u.name + ' ' + (u.email || '')).toLocaleLowerCase('uk'))}" data-team-role="${u.role}"><span class="avatar">${esc(u.initials || u.name.slice(0, 2))}</span><div class="person-detail"><div class="person-name">${esc(u.name)}</div><div class="person-role">${esc(roleLabel(u.role))}${u.role === 'trainee' && u.creatorId ? ' · наставник ' + esc(userName(u.creatorId)) : ''}</div>${u.canManage && u.email ? `<div class="person-role">${esc(u.email)}</div>` : ''}</div>${badge(u.active ? 'Активний' : 'Доступ вимкнено', u.active ? 'green' : '')}${isLeader() ? `<code>${esc(u.id)}</code>` : ''}${u.canManage ? ib('edit', 'edit', `data-table="users" data-id="${u.id}"`, 'Профіль і доступи') : ''}</div>`).join('')}</div></section>`;
}
function settingsContent() {
  if (settingsTab === 'users') return teamSettings();
  if (settingsTab === 'profile') return personalSettings();
  if (settingsTab === 'links') return personalLinksSettings();
  if (settingsTab === 'entities')
    return `<div class="panel"><div class="panel-title"><h3>Виконавці та шаблони документів</h3>${button(icon('plus') + 'ФОП / АО', 'new-entity', '', 'primary')}</div>${S.entities.map((e) => `<div class="team-person"><span class="avatar large">${icon('building')}</span><div class="person-detail"><div class="person-name">${esc(e.name)}</div><div class="person-role">${esc(e.iban || 'Реквізити потрібно заповнити перед затвердженням документів')}</div></div>${ib('edit', 'edit', `data-table="entities" data-id="${e.id}"`, 'Реквізити й шаблони')}</div>`).join('')}</div>`;
  if (settingsTab === 'stages')
    return `<div class="panel"><div class="panel-title"><h3>Робочий простір</h3></div><div class="panel-body"><form id="settings-form"><div class="form-grid">${inputField('firmName', 'Назва команди', S.settings.firmName, 'text', true)}${textareaField('stages', 'Стадії справ — кожна з нового рядка', S.settings.stages.join('\n'))}${textareaField('areas', 'Напрями практики — кожен з нового рядка', S.settings.areas.join('\n'))}</div><div class="actions section-gap"><button class="btn primary" type="submit">Зберегти налаштування</button></div></form></div></div>`;
  if (settingsTab === 'templates') return templatesPanel();
  if (settingsTab === 'import')
    return `<div class="panel"><div class="panel-title"><h3>Імпорт клієнтів і справ</h3></div><div class="panel-body"><p class="small muted">Збережіть таблицю як CSV UTF-8. Після вибору файла зіставте колонки й перегляньте результат до запису. Для справ спочатку потрібні картки клієнтів.</p><div class="actions section-gap">${button(icon('download') + 'Вибрати CSV', 'import', '', 'primary')}</div><div class="footer-note">Імпорт не перезаписує наявні записи. Підтверджені дублі й неоднозначні збіги потрапляють до переліку помилок.</div></div></div>`;
  if (settingsTab === 'trash')
    return `<div class="panel"><div class="panel-title"><h3>Кошик</h3>${badge('До 6 місяців')}</div>${S.trash.length ? `<table><thead><tr><th>Запис</th><th>Видалено</th><th>Відновлення до</th><th></th></tr></thead><tbody>${S.trash.map((x) => `<tr><td>${esc(x.name)}</td><td>${dateLabel(x.deletedAt)}</td><td>${dateLabel(x.expiresAt)}</td><td>${button(icon('restore') + 'Відновити', 'restore', `data-id="${x.id}"`)}</td></tr>`).join('')}</tbody></table>` : empty('Кошик порожній', 'Видалені записи з можливістю відновлення з’являться тут.', '', '', 'trash')}</div>`;
  return '';
}
function templatesPanel() {
  return `<div class="panel"><div class="panel-title"><h3>Шаблони списків завдань</h3>${button(icon('plus') + 'Шаблон', 'new-template', '', 'primary')}</div>${S.taskTemplates.map((t) => `<div class="folder-row">${icon('tasks')}<div class="folder-info"><div class="person-name">${esc(t.name)}</div><div class="person-role">${t.items.length} завдань · дати від опорної події</div></div>${button('Застосувати', 'apply-template', `data-template="${t.id}"`)}${ib('edit', 'edit', `data-table="taskTemplates" data-id="${t.id}"`, 'Редагувати шаблон')}</div>`).join('')}</div>`;
}
function pinWorkspaceHeading() {
  const host = $('#workspace');
  if (!host) return;
  host.classList.toggle('published-dashboard', route === 'dashboard' && !selected);
  const enabled =
    !selected &&
    ['dashboard', 'matters', 'clients', 'tasks', 'bills', 'contacts', 'pulse'].includes(route);
  host.classList.toggle('has-sticky-heading', enabled);
  if (!enabled || host.querySelector(':scope > .workspace-heading')) return;
  const pageHead = host.querySelector(':scope > .page-head');
  if (!pageHead) return;
  const heading = document.createElement('div');
  heading.className = 'workspace-heading';
  pageHead.before(heading);
  heading.append(pageHead);
  const tabs = heading.nextElementSibling;
  if (
    tabs &&
    ['tabs', 'matter-list-navigation', 'task-list-navigation'].some((name) =>
      tabs.classList.contains(name),
    )
  )
    heading.append(tabs);
  if (route === 'dashboard') {
    const summary = heading.nextElementSibling;
    if (summary?.classList.contains('day-summary')) heading.append(summary);
    heading.classList.add('dashboard-heading');
  }
}
let dashboardClockTimer;
function refreshDashboardClock() {
  clearTimeout(dashboardClockTimer);
  if (route !== 'dashboard' || !S) return;
  dashboardClockTimer = setTimeout(
    () => {
      if (route !== 'dashboard' || !S) return;
      const busy = modalConfig || $('.day-editing') || document.activeElement?.matches('#global-search');
      if (busy || document.hidden) {
        refreshDashboardClock();
        return;
      }
      refreshWorkspace();
    },
    60010 - (Date.now() % 60000),
  );
}
function wireView() {
  pinWorkspaceHeading();
  if (route === 'dashboard') dashboardUI.wire();
  else dashboardUI.unmount();
  refreshDashboardClock();
  calculationsUI.wire();
  pulseUI.wire(() => refreshWorkspace());
  lexUI.wire();

  document.querySelectorAll('.sidebar .nav [data-route]').forEach((el) => {
    if (el.classList.contains('active')) el.setAttribute('aria-current', 'page');
    else el.removeAttribute('aria-current');
  });
  document
    .querySelectorAll('.tabs button')
    .forEach((el) => el.setAttribute('aria-pressed', String(el.classList.contains('active'))));
  document
    .querySelectorAll('.sort-button')
    .forEach((el) =>
      el
        .closest('th')
        ?.setAttribute(
          'aria-sort',
          sortKey === el.dataset.key ? (sortAsc ? 'ascending' : 'descending') : 'none',
        ),
    );

  notificationCenter.wire();
  roadmapUI.wire();
  matterNotes.wire();
  matterFinance.wire();
  $('#workspace')?.classList.toggle(
    'matter-notes-workspace',
    route === 'matters' && !!selected && detailTab === 'notes',
  );
  $('#workspace')?.classList.toggle('settings-workspace', route === 'settings');
  if (route === 'notes') notes.mount();
  if (['hearings', 'meetings'].includes(route)) wireCalendar();
  $('#list-search')?.addEventListener('input', (event) => {
    query = event.target.value;
    pageNumber = 0;
    if (!event.isComposing) refreshWorkspace('list-search');
  });
  $('#record-order')?.addEventListener('change', (e) => {
    listPreferences[route].order = e.target.value;
    sortKey = '';
    pageNumber = 0;
    refreshWorkspace();
  });
  document.querySelectorAll('[data-filter-search]').forEach((el) =>
    el.addEventListener('input', () => {
      const q = el.value.toLocaleLowerCase('uk');
      document.querySelectorAll('[data-filter-group]').forEach((row) => {
        if (row.dataset.filterGroup === el.dataset.filterSearch)
          row.hidden = !row.dataset.filterText.includes(q);
      });
    }),
  );
  document.querySelectorAll('[data-list-all]').forEach((el) =>
    el.addEventListener('change', () => {
      listPreferences[route][el.dataset.listAll] = '';
      pageNumber = 0;
      refreshWorkspace();
      document.querySelector('[data-list-all=year]')?.focus({ preventScroll: true });
    }),
  );
  document.querySelectorAll('[data-list-filter]').forEach((el) =>
    el.addEventListener('change', () => {
      const key = el.dataset.listFilter,
        current = filterValues(key === 'area' ? areaFilter : listPreferences[route][key]);
      const values = el.checked
        ? [...new Set([...current, el.value])]
        : current.filter((v) => v !== el.value);
      if (key === 'area') areaFilter = values;
      else listPreferences[route][key] = values;
      pageNumber = 0;
      refreshWorkspace();
    }),
  );
  $('#matter-stage')?.addEventListener('change', async (e) => {
    const m = matter(e.target.dataset.id);
    try {
      await command({
        type: 'save',
        table: 'matters',
        id: m.id,
        version: m.version,
        data: { stage: e.target.value },
      });
      render();
      toast('Стадію справи змінено.');
    } catch (err) {
      toast(err.message, true);
      render();
    }
  });
  const search = $('#global-search');
  search.oninput = globalSearch;
  search.onkeydown = (e) => {
    if (e.key === 'Enter') $('#search-results button')?.click();
  };
  document.querySelectorAll('[data-task]').forEach((input) =>
    input.addEventListener('change', async () => {
      const t = S.tasks.find((x) => x.id === input.dataset.task),
        checks = [...document.querySelectorAll('[data-task]')],
        index = checks.indexOf(input),
        nextId = checks[index + 1]?.dataset.task || checks[index - 1]?.dataset.task,
        checked = input.checked;
      input.disabled = true;
      try {
        await command({
          type: 'save',
          table: 'tasks',
          id: t.id,
          version: t.version,
          data: { status: checked ? 'Виконано' : 'Заплановано' },
        });
        refreshWorkspace();
        const target =
          document.querySelector('[data-task="' + CSS.escape(t.id) + '"]') ||
          document.querySelector('[data-task="' + CSS.escape(nextId || '') + '"]') ||
          document.querySelector('[data-action=new-task]');
        target?.focus({ preventScroll: true });
        toast(checked ? 'Завдання виконано.' : 'Завдання поновлено.');
      } catch (e) {
        toast(e.message, true);
        refreshWorkspace();
        document.querySelector('[data-task="' + CSS.escape(t.id) + '"]')?.focus({ preventScroll: true });
      }
    }),
  );
  wireBoard();
  wireCompletedTaskSelection();
  $('#settings-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await command({
        type: 'settings',
        data: {
          firmName: fd.get('firmName'),
          stages: fd.get('stages').split('\n'),
          areas: fd.get('areas').split('\n'),
        },
      });
      render();
      toast('Налаштування збережено.');
    } catch (err) {
      toast(err.message, true);
    }
  });
  if (settingsTab === 'users') {
    const filter = () => {
      [...document.querySelectorAll('.team-directory [data-team-name]')].forEach(
        (row) =>
          (row.hidden =
            !row.dataset.teamName.includes(($('#team-search')?.value || '').toLocaleLowerCase('uk')) ||
            ($('#team-role-filter')?.value !== 'all' &&
              row.dataset.teamRole !== $('#team-role-filter')?.value)),
      );
    };
    $('#team-search')?.addEventListener('input', filter);
    $('#team-role-filter')?.addEventListener('change', filter);
  }
}
const viewScrollContainers = [
  '#workspace',
  '.nav',
  '.board',
  '.table-wrap',
  '.record-filter-body',
  '.time-scroll',
  '.calendar-inspector-body',
  '.search-results',
  '.notification-popover-body',
];
const viewContextKey = () =>
  JSON.stringify([route, selected, tab, detailTab, route === 'settings' ? settingsTab : null]);
function controlLocator(element) {
  if (!element?.matches || element === document.body) return null;
  if (element.id) return '#' + CSS.escape(element.id);
  if (element.matches('summary') && element.parentElement?.matches('details')) {
    const parent = controlLocator(element.parentElement);
    if (parent) return parent + '>summary';
  }
  const keys = [
    'data-action',
    'data-id',
    'data-table',
    'data-route',
    'data-key',
    'data-task',
    'data-select-completed',
    'data-scope',
    'data-value',
    'data-kind',
    'data-mode',
    'data-date',
    'data-room',
    'data-stage',
    'data-widget',
    'data-offset',
    'data-quick',
    'data-filter-key',
    'data-filter-search',
    'data-list-filter',
    'data-list-all',
    'data-calculation-filter',
    'data-board-tools',
    'data-board-move',
    'data-case-finance',
    'name',
  ];
  const form = element.closest('[data-board-move]');
  if (form && form !== element)
    return `[data-board-move="${CSS.escape(form.dataset.boardMove)}"] ${element.localName}`;
  const attributes = keys
    .filter((key) => element.hasAttribute(key))
    .map((key) => `[${key}="${CSS.escape(element.getAttribute(key))}"]`);
  if (element.hasAttribute('value'))
    attributes.push(`[value="${CSS.escape(element.getAttribute('value'))}"]`);
  if (!attributes.length && element.hasAttribute('aria-label'))
    attributes.push(`[aria-label="${CSS.escape(element.getAttribute('aria-label'))}"]`);
  if (!attributes.length) return null;
  const section = element.closest('#search-results,.board,.sidebar,.topbar,#workspace');
  const prefix = section?.id
    ? '#' + CSS.escape(section.id) + ' '
    : section?.matches('.board')
      ? '.board '
      : section?.matches('.sidebar')
        ? '.sidebar '
        : section?.matches('.topbar')
          ? '.topbar '
          : '';
  return prefix + element.localName + attributes.join('');
}
function captureViewContext(focusId = '', sourceElement = null) {
  const covered = document.body.classList.contains('privacy-covered');
  const active =
    sourceElement ||
    (focusId
      ? document.getElementById(focusId)
      : covered
        ? privacyFocus?.element
        : document.activeElement);
  const focusSelector = controlLocator(active);
  const input = $('#global-search');
  const readControls =
    '[data-filter-search],#team-search,#team-role-filter,[data-board-tools][open] select';
  const details =
    'details[data-filter-key][open],details[data-board-tools][open],details.case-activity-past';
  return {
    key: viewContextKey(),
    inputText: input?.value ?? '',
    showResults: Boolean($('#search-results .search-results')),
    active: focusSelector && {
      selector: focusSelector,
      index: [...document.querySelectorAll(focusSelector)].indexOf(active),
      start: active.selectionStart,
      end: active.selectionEnd,
      direction: active.selectionDirection,
      workspace: Boolean(active.closest('#workspace')),
    },
    dayScroll:
      route === 'dashboard'
        ? [...document.querySelectorAll('[data-day-card]')]
            .map((card) => [
              card.dataset.dayCard,
              card.querySelector('.day-widget-content')?.scrollTop || 0,
              card.querySelector('.day-plans')?.scrollTop || 0,
            ])
            .filter(([, content, plans]) => content || plans)
        : [],
    scroll: viewScrollContainers.map((selector) => [
      selector,
      [...document.querySelectorAll(selector)].map((el) => [el.scrollTop, el.scrollLeft]),
    ]),
    controls: [...document.querySelectorAll(readControls)].map((el) => [controlLocator(el), el.value]),
    details: [...document.querySelectorAll(details)].map((el) => [
      controlLocator(el) ||
        (el.classList.contains('case-activity-past') ? 'details.case-activity-past' : null),
      el.open,
    ]),
  };
}
function restoreViewContext(context, { whole = false, search = whole } = {}) {
  if (context.key !== viewContextKey()) return;
  const input = $('#global-search');
  if (search && input) {
    input.value = context.inputText;
    if (context.showResults && context.inputText) globalSearch({ target: input });
  }
  for (const [selector, open] of context.details) {
    const element = selector && $(selector);
    if (element) element.open = open;
  }
  for (const [selector, value] of context.controls) {
    const el = selector && $(selector);
    if (
      !el ||
      el.value === value ||
      (el.matches('select') && ![...el.options].some((option) => option.value === value))
    )
      continue;
    el.value = value;
    if (el.matches('[data-filter-search],#team-search')) el.dispatchEvent(new Event('input'));
    if (el.id === 'team-role-filter') el.dispatchEvent(new Event('change'));
  }
  const focus = context.active;
  if (focus) {
    const target = [...document.querySelectorAll(focus.selector)][Math.max(0, focus.index)];
    const covered = document.body.classList.contains('privacy-covered');
    if (target && !target.matches(':disabled')) {
      if (covered)
        privacyFocus = {
          element: target,
          start: focus.start ?? null,
          end: focus.end ?? null,
          range: null,
        };
      else {
        target.focus({ preventScroll: true });
        if (typeof focus.start === 'number')
          target.setSelectionRange?.(focus.start, focus.end, focus.direction || 'none');
      }
    } else if (!covered && focus.workspace) {
      const heading = $('#workspace .page-head h1, #workspace .detail-head h1');
      heading?.setAttribute('tabindex', '-1');
      heading?.focus({ preventScroll: true });
    }
  }
  for (const [id, content, plans] of context.dayScroll || []) {
    const card = document.querySelector(`[data-day-card="${CSS.escape(id)}"]`);
    if (content) card?.querySelector('.day-widget-content')?.scrollTo(0, content);
    if (plans) card?.querySelector('.day-plans')?.scrollTo(0, plans);
  }
  for (const [selector, positions] of context.scroll) {
    if (!whole && !['#workspace', '.board', '.record-filter-body'].includes(selector)) continue;
    document.querySelectorAll(selector).forEach((el, i) => {
      if (positions[i]) {
        el.scrollTop = positions[i][0];
        el.scrollLeft = positions[i][1];
      }
    });
  }
}
function refreshWorkspace(focusId = '') {
  if (backgroundEditor || modalConfig?.fullPage) return;
  const workspace = $('#workspace');
  if (!workspace) return;
  const context = captureViewContext(focusId);
  workspace.classList.toggle('record-workspace', !!selected && ['clients', 'matters'].includes(route));
  workspace.innerHTML = view();
  wireView();
  restoreViewContext(context);
}
function globalSearch(e) {
  const q = e.target.value.trim().toLocaleLowerCase('uk');
  const host = $('#search-results');
  if (!q) {
    host.innerHTML = '';
    return;
  }
  const hits = [];
  for (const m of S.matters)
    if (
      (
        m.number +
        ' ' +
        m.title +
        ' ' +
        searchCourts(m) +
        ' ' +
        (m.criminalProceedingNumber || '') +
        ' ' +
        (m.judge || '') +
        ' ' +
        (m.court || '')
      )
        .toLocaleLowerCase('uk')
        .includes(q)
    )
      hits.push({
        type: 'Справа' + (m.criminalProceedingNumber ? ' · КП № ' + m.criminalProceedingNumber : ''),
        title: m.number + ' · ' + m.title,
        action: 'open-matter',
        id: m.id,
      });
  for (const c of S.clients)
    if (
      [c.name, c.phone, formatPhoneList(c.phone), c.email]
        .join(' ')
        .toLocaleLowerCase('uk')
        .includes(q) ||
      phoneSearchMatches(c.phone, q)
    )
      hits.push({ type: 'Клієнт', title: c.name, action: 'open-client', id: c.id });
  for (const n of S.notes || [])
    if ((n.title + ' ' + JSON.stringify(n.content)).toLocaleLowerCase('uk').includes(q))
      hits.push({ type: 'Нотатка', title: n.title, action: 'open-note', id: n.id });
  if (S.actor.role === 'reception')
    for (const event of [
      ...S.hearings.map((x) => ({ ...x, table: 'hearings', title: userName(x.advocateId) })),
      ...S.meetings.map((x) => ({ ...x, table: 'meetings', title: x.participants + ' · ' + x.room })),
    ])
      if (event.title.toLocaleLowerCase('uk').includes(q))
        hits.push({
          type: 'Подія',
          title: event.title,
          action: 'event-detail',
          id: event.id,
          table: event.table,
        });
  host.innerHTML = `<div class="search-results">${
    hits.length
      ? hits
          .slice(0, 12)
          .map(
            (h) =>
              `<button data-action="${h.action}" data-id="${h.id}" ${h.table ? `data-table="${h.table}"` : ''}><div class="search-kind">${esc(h.type)}</div>${esc(h.title)}</button>`,
          )
          .join('')
      : '<div class="empty" style="padding:18px">Нічого не знайдено</div>'
  }</div>`;
}
function inputField(name, label, value = '', type = 'text', full = false, hint = '', extra = '') {
  if (name === 'phone') {
    value = formatPhoneList(value);
    type = 'tel';
    extra += ' inputmode="tel" placeholder="+380 XX XXX XX XX"';
  }
  return `<div class="field ${full ? 'full' : ''}"><label for="field-${name}">${esc(label)}</label><input id="field-${name}" name="${name}" type="${type}" value="${esc(value ?? '')}" ${extra}>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
}
function textareaField(name, label, value = '', rows = 3) {
  return `<div class="field full"><label for="field-${name}">${esc(label)}</label><textarea id="field-${name}" name="${name}" rows="${rows}">${esc(value)}</textarea></div>`;
}
function selectField(name, label, options, value = '', full = false, hint = '', optionsMarkup = null) {
  return `<div class="field ${full ? 'full' : ''}"><label for="field-${name}">${esc(label)}</label><select id="field-${name}" name="${name}">${
    optionsMarkup ??
    options
      .map((o) => {
        const [v, l] = Array.isArray(o) ? o : [o, o];
        return `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`;
      })
      .join('')
  }</select>${hint ? `<span class="hint">${esc(hint)}</span>` : ''}</div>`;
}
function checkField(name, label, options, values = [], disabled = false) {
  return `<div class="field full"><label>${esc(label)}</label><div class="checks">${options.map(([id, text]) => `<label class="check"><input type="checkbox" name="${name}" value="${esc(id)}" ${values.includes(id) ? 'checked' : ''} ${disabled ? 'disabled' : ''}>${esc(text)}</label>`).join('')}</div></div>`;
}
function clientPicker(values = []) {
  return `<div class="field full client-picker"><div class="client-picker-heading"><label for="client-search">Клієнти *</label>${moduleAllowed('clients') && ['leader', 'lawyer'].includes(S.actor.role) ? button(icon('plus') + 'Новий клієнт', 'matter-new-client', '', 'link') : ''}</div><div class="picked-clients">${pickedClients(values)}</div><div class="client-search-wrap"><input id="client-search" type="search" placeholder="Знайти клієнта…" autocomplete="off" aria-controls="client-options" aria-expanded="false"><div id="client-options" class="client-options" hidden></div></div><span class="hint">Введіть назву, телефон або ідентифікатор.</span></div>`;
}
function pickedClients(ids) {
  return ids
    .map(
      (id) =>
        `<span class="picked-client"><input type="checkbox" name="clientIds" value="${esc(id)}" checked hidden><span>${esc(client(id)?.name || id)}</span><button type="button" data-unpick-client="${esc(id)}" aria-label="Прибрати клієнта ${esc(client(id)?.name || id)}">${icon('close')}</button></span>`,
    )
    .join('');
}
function wireClientPicker(form) {
  const search = $('#client-search', form),
    options = $('#client-options', form),
    picked = $('.picked-clients', form);
  if (!search) return;
  const ids = () => [...picked.querySelectorAll('input:checked')].map((input) => input.value);
  const close = () => {
    options.hidden = true;
    search.setAttribute('aria-expanded', 'false');
  };
  const show = () => {
    const selected = new Set(ids()),
      q = search.value.trim().toLocaleLowerCase('uk');
    const hits = S.clients.filter(
      (c) =>
        !selected.has(c.id) &&
        ([c.name, c.phone, c.email, c.taxId, c.address].join(' ').toLocaleLowerCase('uk').includes(q) ||
          phoneSearchMatches(c.phone, q)),
    );
    options.innerHTML = hits.length
      ? hits
          .slice(0, 8)
          .map(
            (c) =>
              `<button type="button" data-pick-client="${esc(c.id)}"><strong>${esc(c.name)}</strong><span>${esc([c.taxId, formatPhoneList(c.phone)].filter(Boolean).join(' · '))}</span></button>`,
          )
          .join('') +
        `<div class="picker-count">${hits.length > 8 ? 'Показано 8 із ' + hits.length + '. Уточніть пошук.' : hits.length + ' знайдено'}</div>`
      : '<div class="picker-count">Клієнтів не знайдено. Змініть запит.</div>';
    options.hidden = false;
    search.setAttribute('aria-expanded', 'true');
  };
  const change = (values) => {
    picked.innerHTML = pickedClients(values);
    form.dispatchEvent(new Event('change', { bubbles: true }));
  };
  search.addEventListener('input', (e) => {
    e.stopPropagation();
    show();
  });
  search.addEventListener('focus', show);
  search.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      show();
      options.querySelector('button')?.focus();
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!options.hidden) options.querySelector('button')?.click();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  });
  options.addEventListener('keydown', (e) => {
    const buttons = [...options.querySelectorAll('button')],
      index = buttons.indexOf(e.target);
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      buttons[
        Math.max(0, Math.min(buttons.length - 1, index + (e.key === 'ArrowDown' ? 1 : -1)))
      ]?.focus();
    }
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      search.focus();
      close();
    }
  });
  form.addEventListener('click', (e) => {
    const add = e.target.closest('[data-pick-client]'),
      remove = e.target.closest('[data-unpick-client]');
    if (add) {
      search.value = '';
      change([...ids(), add.dataset.pickClient]);
      search.focus();
      close();
    } else if (remove) {
      change(ids().filter((id) => id !== remove.dataset.unpickClient));
      close();
    }
  });
  form.addEventListener('focusout', (e) => {
    if (!e.relatedTarget?.closest('.client-picker')) close();
  });
  form.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('.client-picker')) close();
  });
}
function selectClientForMatter(id) {
  if (
    !backgroundEditor?.config ||
    backgroundEditor.config.table !== 'matters' ||
    !S.clients.some((c) => c.id === id)
  )
    return;
  closeModal(true);
  const form = $('#record-form'),
    picked = $('.picked-clients', form),
    ids = [...form.querySelectorAll('[name=clientIds]:checked')].map((x) => x.value);
  picked.innerHTML = pickedClients([...new Set([...ids, id])]);
  $('#client-search', form).value = '';
  form.dispatchEvent(new Event('change', { bubbles: true }));
  $('#client-search', form).focus();
  modalDirty = true;
}
function formSuggestionClose(el) {
  const host = el.closest('.field')?.querySelector('.suggestion-popup');
  if (host) {
    host.hidden = true;
    host.toggle?.setAttribute('aria-expanded', 'false');
  }
}
function wireMatterSuggestions(form, id) {
  const hosts = [...form.querySelectorAll('[data-suggest-for]')];
  for (const host of hosts) {
    const field = form.elements[host.dataset.suggestFor].closest('.field');
    host.className = 'suggestion-popup';
    host.hidden = true;
    field.classList.add('has-suggestions');
    field.append(host);
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'suggestion-toggle';
    toggle.textContent = 'Підказки';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.hidden = true;
    field.querySelector('label').append(toggle);
    host.toggle = toggle;
    toggle.addEventListener('click', () => show(host, !host.hidden, false));
    const input = form.elements[host.dataset.suggestFor];
    input.addEventListener('focus', () => show(host, false, true));
    input.addEventListener('input', () => show(host, false, true));
    field.addEventListener('focusout', (e) => {
      if (!field.contains(e.relatedTarget)) show(host, true, false);
    });
    field.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !host.hidden) {
        e.preventDefault();
        e.stopPropagation();
        show(host, true, false);
        input.focus();
      }
    });
  }
  function show(host, hide, filter) {
    const key = host.dataset.suggestFor,
      input = form.elements[key],
      q = filter ? input.value.trim().toLocaleLowerCase('uk') : '';
    const values = (host.values || []).filter((v) => !q || v.toLocaleLowerCase('uk').includes(q));
    host.innerHTML = `<span>З доступних справ цього клієнта</span>${values.map((value) => button(esc(value), 'matter-suggestion', `data-field="${key}" data-value="${esc(value)}"`, 'suggestion-chip')).join('')}`;
    host.hidden = hide || !values.length;
    host.toggle.setAttribute('aria-expanded', String(!host.hidden));
  }
  const update = () => {
    const ids = [...form.querySelectorAll('[name=clientIds]:checked')].map((x) => x.value);
    const related = S.matters
      .filter((m) => m.id !== id && m.clientIds.some((x) => ids.includes(x)))
      .sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    for (const host of hosts) {
      host.values = [...new Set(related.map((m) => m[host.dataset.suggestFor]).filter(Boolean))].slice(
        0,
        5,
      );
      host.toggle.hidden = !host.values.length;
      show(host, true, false);
    }
  };
  form.addEventListener('change', (e) => {
    if (e.target === form || e.target.name === 'clientIds') update();
  });
  update();
}
function selectMatterScreen(name, focusTab = false) {
  const editor = $('.matter-editor');
  if (!editor) return;
  editor.querySelectorAll('[data-matter-screen]').forEach((button) => {
    const active = button.dataset.matterScreen === name;
    button.setAttribute('aria-selected', String(active));
    button.tabIndex = active ? 0 : -1;
    if (active && focusTab) button.focus();
  });
  editor
    .querySelectorAll('.matter-editor-screen')
    .forEach((panel) => (panel.hidden = panel.id !== `matter-screen-${name}`));
  const results = $('#client-options', editor);
  if (results) results.hidden = true;
  $('#client-search', editor)?.setAttribute('aria-expanded', 'false');
  $('.matter-editor-scroll', editor).scrollTop = 0;
}
function wireMatterScreens() {
  const tabs = $('.matter-editor-tabs'),
    buttons = [...tabs.querySelectorAll('[role="tab"]')];
  tabs.addEventListener('click', (event) => {
    const button = event.target.closest('[data-matter-screen]');
    if (button) selectMatterScreen(button.dataset.matterScreen);
  });
  tabs.addEventListener('keydown', (event) => {
    const index = buttons.indexOf(event.target);
    if (index < 0) return;
    let next;
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = (index + 1) % buttons.length;
    else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft')
      next = (index + buttons.length - 1) % buttons.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = buttons.length - 1;
    else return;
    event.preventDefault();
    selectMatterScreen(buttons[next].dataset.matterScreen, true);
  });
}
function matterFormBlock(id, label, body) {
  return `<section id="${id}" class="matter-form-block"><h2>${esc(label)}</h2><div class="form-grid">${body}</div></section>`;
}
const userOptions = () => activeLawyers().map((u) => [u.id, u.name]);
function taskAssigneeField(record = {}) {
  const id = record.assigneeId || S.actor.id;
  return isLeader()
    ? selectField('assigneeId', 'Виконавець', userOptions(), id)
    : `<input type="hidden" name="assigneeId" value="${esc(id)}">`;
}
function taskPriorityField(record = {}) {
  return isLeader() || !record.creatorId || record.creatorId === S.actor.id
    ? selectField('priority', 'Пріоритет', TASK_PRIORITIES, record.priority || TASK_PRIORITIES[0])
    : `<div class="field"><label>Пріоритет</label><span>${taskPriorityBadge(record)}</span></div>`;
}
function taskPriorityBadge(task, hideNormal = false) {
  const value = task.priority || TASK_PRIORITIES[0];
  return hideNormal && value === TASK_PRIORITIES[0]
    ? ''
    : badge(value, value === 'Терміновий' ? 'red' : value === 'Високий' ? 'amber' : '');
}
function showModal(title, body, footer = '', width = '') {
  if (!document.activeElement?.closest('.dialog')) modalReturnFocus = document.activeElement;
  if (modalConfig?.fullPage && !backgroundEditor) {
    const host = $('#workspace'),
      attrs = [];
    backgroundEditor = { config: modalConfig, dirty: modalDirty, focus: document.activeElement, attrs };
    for (const el of host.querySelectorAll('[id]')) {
      attrs.push([el, 'id', el.id]);
      el.id = 'background-' + el.id;
    }
    for (const el of host.querySelectorAll('[form="record-form"]')) {
      attrs.push([el, 'form', 'record-form']);
      el.setAttribute('form', 'background-record-form');
    }
    host.inert = true;
  }
  modalDirty = false;
  modalConfig = null;
  $('#overlay-root').innerHTML =
    `<div class="dialog-backdrop"><section class="dialog ${width}" role="dialog" aria-modal="true" aria-labelledby="dialog-title"><header class="dialog-header"><h2 id="dialog-title">${esc(title)}</h2>${ib('close', 'close-modal', '', 'Закрити')}</header><div class="dialog-body"><div id="dialog-error" class="dialog-error" role="alert"></div>${body}</div>${footer ? `<footer class="dialog-footer">${footer}</footer>` : ''}</section></div>`;
  $('#overlay-root').querySelector('input,select,textarea,button')?.focus();
}
function closeModal(force = false) {
  if (modalDirty && !force && !window.confirm('Є незбережені зміни. Закрити форму?')) return false;
  const full = modalConfig?.fullPage;
  $('#overlay-root').innerHTML = '';
  if (modalConfig?.blobURL) URL.revokeObjectURL(modalConfig.blobURL);
  modalConfig = null;
  modalDirty = false;
  if (backgroundEditor) {
    const saved = backgroundEditor;
    backgroundEditor = null;
    for (const [el, name, value] of saved.attrs) el.setAttribute(name, value);
    $('#workspace').inert = false;
    modalConfig = saved.config;
    modalDirty = saved.dirty;
    saved.focus?.focus({ preventScroll: true });
  } else if (full) refreshWorkspace();
  else if (modalReturnFocus?.isConnected) modalReturnFocus.focus({ preventScroll: true });
  return true;
}
let errorFocus = null;
function dialogError(error) {
  const label = error.details?.label,
    field = error.details?.field
      ? document.querySelector('[name="' + CSS.escape(error.details.field) + '"]')
      : label
        ? [...document.querySelectorAll('#record-form .field')]
            .find((el) =>
              el
                .querySelector('label')
                ?.textContent.replace(/\s*\*\s*$/u, '')
                .trim()
                .startsWith(label),
            )
            ?.querySelector('input,select,textarea')
        : null;
  errorFocus = field || document.activeElement;
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    const container = field.closest('.field'),
      hint = document.createElement('span');
    hint.className = 'field-error';
    hint.id = 'field-error-' + crypto.randomUUID();
    hint.textContent = error.message;
    container?.querySelector('.field-error')?.remove();
    container?.append(hint);
    field.setAttribute('aria-errormessage', hint.id);
    field.addEventListener(
      'input',
      () => {
        field.removeAttribute('aria-invalid');
        field.removeAttribute('aria-errormessage');
        hint.remove();
      },
      { once: true },
    );
  }
  $('#error-popup')?.remove();
  const host = document.createElement('div');
  host.id = 'error-popup';
  host.className = 'dialog-backdrop error-backdrop';
  host.innerHTML = `<section class="dialog small" role="alertdialog" aria-modal="true" aria-labelledby="error-title" aria-describedby="error-message"><header class="dialog-header"><h2 id="error-title">Перевірте дані</h2></header><div class="dialog-body" id="error-message">${esc(error.message || error)}</div><footer class="dialog-footer">${button('Зрозуміло', 'dismiss-error', '', 'primary')}</footer></section>`;
  document.body.append(host);
  host.querySelector('button').focus();
}
function matterDuplicateBody(error) {
  return `${error.details.restricted ? '<p>Також є збіг у справі з обмеженим доступом. Зверніться до керівника.</p>' : ''}${(error.details.matters || []).map((m) => `<div class="duplicate-candidate"><strong>${esc(m.number)} · ${esc(m.title)}</strong><span>${esc(m.criminalProceedingNumber ? 'КП № ' + m.criminalProceedingNumber : m.courtNumber || 'Судовий номер ще не зазначено')}${m.trashId ? ' · у кошику' : ''}</span>${!m.trashId ? button('Відкрити наявну справу', 'duplicate-open', `data-id="${m.id}"`) : m.canRestore ? button('Відновити справу', 'duplicate-restore', `data-id="${m.trashId}"`) : ''}</div>`).join('')}`;
}
function matterDuplicateError(error) {
  dialogError(error);
  $('#error-message').insertAdjacentHTML('beforeend', matterDuplicateBody(error));
}
async function reviewMatterDuplicate(error) {
  matterDuplicateError(error);
  const host = $('#error-popup');
  host.querySelector('#error-title').textContent = 'Перевірка схожої справи';
  host
    .querySelector('#error-message')
    .insertAdjacentHTML(
      'beforeend',
      '<label class="duplicate-reason">Чому потрібна окрема справа?<textarea id="duplicate-reason" rows="3" minlength="10" maxlength="1000" placeholder="Наприклад: окрема вимога за іншим договором"></textarea></label>',
    );
  host.querySelector('.dialog-footer').innerHTML =
    button('Повернутися до форми', 'dismiss-error') +
    button('Створити окрему справу', 'review-duplicate', '', 'primary');
  return new Promise((resolve) => {
    host.reviewResolve = resolve;
    host.querySelector('[data-action=review-duplicate]').addEventListener('click', () => {
      const input = host.querySelector('textarea');
      if (input.value.trim().length < 10) {
        input.setCustomValidity('Коротко поясніть відмінність — щонайменше 10 символів.');
        input.reportValidity();
        input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
        return;
      }
      const reason = input.value.trim();
      host.reviewResolve = null;
      dismissError();
      resolve(reason);
    });
    host.querySelector('textarea').focus();
  });
}
function dismissError() {
  const host = $('#error-popup');
  host?.reviewResolve?.(null);
  host?.remove();
  if (errorFocus?.isConnected) errorFocus.focus();
  errorFocus = null;
}

function openEditor(table, id = null, defaults = {}) {
  if (table === 'hearings' && route === 'hearings' && roseGlasses.active(S.actor.id)) {
    roseGlasses.reset();
    refreshWorkspace();
  }
  const existing = id ? S[table]?.find((x) => x.id === id) : null;
  if (id && !existing) {
    toast('Запис недоступний.', true);
    return;
  }
  const titles = {
    enforcements: ['Нове виконавче провадження', 'Редагувати провадження'],
    contacts: ['Новий контакт', 'Редагувати контакт'],
    clients: ['Новий клієнт', 'Редагувати клієнта'],
    matters: ['Нова справа', 'Редагувати справу'],
    hearings: ['Нове засідання', 'Редагувати засідання'],
    meetings: ['Нова зустріч', 'Редагувати зустріч'],
    tasks: ['Нове завдання', 'Редагувати завдання'],
    documents: ['Додати документ', 'Редагувати документ'],
    timeEntries: ['Запис роботи', 'Редагувати запис роботи'],
    bills: ['Нові рахунок і акт', 'Редагувати чернетку'],
    payments: ['Оплата або повернення', 'Редагувати оплату'],
    users: ['Новий профіль', 'Редагувати профіль'],
    entities: ['Новий ФОП / АО', 'Реквізити й шаблони'],
    taskTemplates: ['Новий шаблон завдань', 'Редагувати шаблон'],
  };
  const r = { ...defaults, ...(existing || {}) };
  if (['bills', 'payments', 'timeEntries'].includes(table) && !financeMatters().length) {
    toast('Потрібна справа, де ви безпосередньо залучені до команди.', true);
    return;
  }
  const m =
    matter(r.matterId) ||
    (!['bills', 'payments', 'timeEntries'].includes(table) ? S.matters[0] : undefined);
  r.matterId ??= m?.id || '';
  if (['hearings', 'meetings', 'tasks', 'enforcements'].includes(table) && !id && !defaults.matterId)
    r.matterId = '';
  let fields = '';
  if (table === 'contacts')
    fields =
      inputField('name', 'ПІБ / назва *', r.name, 'text', true, '', 'required') +
      selectField(
        'category',
        'Категорія',
        [
          ...new Set(
            ['Суддя', 'Помічник судді', 'Секретар', 'Апарат суду', 'Експерт', 'Інше', r.category].filter(
              Boolean,
            ),
          ),
        ],
        r.category || 'Інше',
      ) +
      inputField('position', 'Посада', r.position) +
      inputField('organization', 'Організація / суд', r.organization, 'text', true) +
      inputField('phone', 'Телефон', r.phone, 'tel') +
      inputField('email', 'Електронна пошта', r.email, 'email') +
      inputField('address', 'Адреса', r.address, 'text', true) +
      (existing && existing.creatorId !== S.actor.id
        ? `<input type="hidden" name="visibility" value="${esc(r.visibility)}">`
        : selectField(
            'visibility',
            'Видимість',
            [
              ['shared', 'Спільний · для всіх'],
              ['private', 'Особистий · лише для мене'],
            ],
            r.visibility || 'shared',
            true,
          )) +
      textareaField('notes', 'Нотатки', r.notes || '', 2);
  if (table === 'clients')
    fields =
      selectField(
        'kind',
        'Тип клієнта',
        [
          ['person', 'Фізична особа'],
          ['company', 'Організація'],
        ],
        r.kind || 'person',
      ) +
      inputField('name', 'ПІБ / назва *', r.name, 'text', false, '', 'required') +
      inputField('phone', 'Телефон', r.phone, 'tel') +
      inputField('email', 'Електронна пошта', r.email, 'email') +
      inputField('taxId', 'Ідентифікаційний номер', r.taxId) +
      inputField('address', 'Адреса', r.address) +
      (!r.inlineMatterClient && (!existing || r.canContract) ? clientContractFields(r) : '') +
      `<div class="field full"><span class="hint">Достатньо ПІБ/назви й одного контакту. Схожі картки перевіримо перед збереженням.</span></div>`;
  if (table === 'matters') {
    const team = r.memberIds || [S.actor.id];
    const financial = !existing || r.canFinance;
    const canManage = !existing || r.canManageTeam;
    const basic = matterFormBlock(
      'form-basic',
      'Справа і клієнти',
      courtsUI.teamNote(defaults.courtSelection) +
        inputField('title', 'Назва справи *', r.title, 'text', true, '', 'required') +
        courtsUI.partyPicker(r) +
        clientPicker(r.clientIds || []) +
        selectField('status', 'Стан', STATES, r.status || STATES[0]) +
        selectField('area', 'Напрям', S.settings.areas, r.area || S.settings.areas[0]) +
        `<div class="field full suggestion-row" data-suggest-for="area"></div>` +
        selectField(
          'stage',
          'Стадія',
          S.settings.stages,
          r.stage || S.settings.stages[0],
          true,
          '',
          stageOptionsHTML(
            { ...r, area: r.area || S.settings.areas[0], stage: r.stage || S.settings.stages[0] },
            S.settings.stages,
            esc,
          ),
        ),
    );
    const teamFields = matterFormBlock(
      'form-team',
      'Суд і команда',
      inputField(
        'criminalProceedingNumber',
        'Номер кримінального провадження',
        r.criminalProceedingNumber,
        'text',
        false,
        '',
        'inputmode="numeric" maxlength="40"',
      ) +
        inputField('criminalProceedingDate', 'Дата реєстрації КП', r.criminalProceedingDate, 'date') +
        courtsUI.primary(r) +
        checkField(
          'memberIds',
          'Учасники справи',
          activeLawyers()
            .filter((u) => u.role !== 'trainee')
            .map((u) => [u.id, u.name]),
          team,
          !canManage,
        ) +
        selectField(
          'responsibleId',
          'Відповідальний',
          activeLawyers()
            .filter((u) => u.role !== 'trainee')
            .map((u) => [u.id, u.name]),
          r.responsibleId || S.actor.id,
          true,
        ),
    );
    const finance = financial
      ? inputField('quoted', 'Озвучено', r.quoted, 'number', false, '', 'min="0" step="0.01"') +
        inputField('agreed', 'Погоджено', r.agreed, 'number', false, '', 'min="0" step="0.01"') +
        selectField('currency', 'Валюта', ['UAH', 'USD', 'EUR'], r.currency || 'UAH') +
        inputField('rate', 'Ставка / год', r.rate, 'number', false, '', 'min="0" step="0.01"') +
        selectField(
          'entityId',
          'Отримувач · ФОП / АО',
          [['', 'Обрати пізніше'], ...S.entities.map((e) => [e.id, e.name])],
          r.entityId || '',
          true,
        )
      : '';
    const additional =
      matterFormBlock(
        financial ? 'form-finance' : 'form-notes',
        financial ? 'Розрахунки та робочі нотатки' : 'Робочі нотатки',
        finance + textareaField('description', 'Опис справи', r.description || '', 4),
      ) +
      matterFormBlock(
        'form-contract',
        financial ? 'Договір та пов’язані особи' : 'Пов’язані особи',
        (financial ? matterContractFields(r) : '') +
          textareaField('related', 'Особи та їхні ролі', r.related || '', 4),
      );
    fields = `<div id="matter-screen-main" class="matter-editor-screen" role="tabpanel" aria-labelledby="matter-tab-main">${basic}${teamFields}</div><div id="matter-screen-additional" class="matter-editor-screen" role="tabpanel" aria-labelledby="matter-tab-additional" hidden>${additional}</div>`;
  }
  if (table === 'hearings' || table === 'meetings') {
    const start = r.start || '';
    const end =
      r.end ||
      (start
        ? new Date(calendarEventInstant(start) + (table === 'meetings' ? 15 : 30) * 60000).toISOString()
        : '');
    r.start = start;
    r.end = end;
    fields = r.restricted
      ? `<div class="restricted-note field full">${icon('lock')}Матеріали пов’язаної справи недоступні. Можна змінити час, приміщення та учасників зустрічі.</div>`
      : table === 'hearings'
        ? hearingMatterPicker(S, r.matterId, esc)
        : hearingMatterPicker(S, r.matterId || '', esc, {
            required: false,
            label: 'Прив’язка до справи',
            repeat: false,
            context: 'meetings',
          });
    if (table === 'meetings')
      fields +=
        (!r.restricted ? inputField('title', 'Назва зустрічі', r.title || '', 'text', true) : '') +
        selectField('room', 'Приміщення *', S.settings.rooms, r.room || S.settings.rooms[0], true);
    fields +=
      inputField(
        'start',
        table === 'hearings' ? 'Початок за Києвом *' : 'Початок за Києвом',
        calendarWallTime(start),
        'datetime-local',
        false,
        '',
        table === 'hearings' ? 'required' : '',
      ) +
      inputField(
        'end',
        table === 'hearings' ? 'Завершення за Києвом *' : 'Завершення за Києвом',
        calendarWallTime(end),
        'datetime-local',
        false,
        '',
        table === 'hearings' ? 'required' : '',
      );
    if (table === 'hearings')
      fields +=
        courtsUI.hearingFields() +
        selectField(
          'advocateId',
          'Один адвокат *',
          S.users.filter((u) => u.active && u.role === 'leader').map((u) => [u.id, u.name]),
          r.advocateId ||
            m?.memberIds.find((id) => S.users.find((u) => u.id === id)?.role === 'leader') ||
            S.users.find((u) => u.active && u.role === 'leader')?.id,
          true,
        ) +
        inputField('court', 'Суд *', r.court, 'text', false, '', 'required') +
        inputField('location', 'Зал / формат участі', r.location) +
        textareaField('notes', 'Нотатка', r.notes || '') +
        ``;
    else
      fields += `<div class="field full meeting-participants"><label>Учасники</label><div class="meeting-author">${esc(userName(r.creatorId || S.actor.id))} <span class="muted">· організатор</span></div><input id="meeting-people-search" placeholder="Знайти працівника" aria-label="Пошук учасника зустрічі" autocomplete="off"><div class="meeting-people">${S.users
        .filter((u) => u.active && u.id !== (r.creatorId || S.actor.id))
        .map(
          (u) =>
            `<label class="check" data-meeting-person="${esc(u.name.toLocaleLowerCase('uk'))}"><input type="checkbox" name="participantIds" value="${u.id}" ${(r.participantIds || []).includes(u.id) ? 'checked' : ''}>${esc(u.name)}</label>`,
        )
        .join('')}</div></div>`;
  }
  if (table === 'tasks')
    fields =
      inputField('title', 'Завдання *', r.title, 'text', true, '', 'required') +
      hearingMatterPicker(S, r.matterId || '', esc, {
        required: false,
        repeat: false,
        context: 'tasks',
      }) +
      `<div class="full task-assignment-row ${isLeader() ? 'has-assignee' : ''}">${taskAssigneeField(r)}${taskPriorityField(r)}</div><div class="full task-deadline-row">` +
      inputField('due', 'Строк *', r.due || today(), 'date', false, '', 'required') +
      `<div class="field task-time-field"><span class="task-time-label">Точний час строку <small>Необов’язково</small></span><details class="task-time-option" ${r.dueTime ? 'open' : ''}><summary><span>${icon('clock')}<span class="task-time-value">${esc(r.dueTime || 'Додати час')}</span></span>${icon('down')}</summary>${inputField('dueTime', 'До котрої години', r.dueTime || '', 'time')}</details></div>` +
      `</div>`;
  if (table === 'timeEntries')
    fields =
      hearingMatterPicker(S, r.matterId, esc, { financial: true, repeat: false, context: 'bills' }) +
      inputField('description', 'Послуга *', r.description, 'text', true, '', 'required') +
      inputField('date', 'Дата роботи', r.date || today(), 'date') +
      selectField(
        'userId',
        'Виконавець',
        (m?.memberIds || []).map((id) => [id, userName(id)]),
        r.userId || (m?.memberIds.includes(S.actor.id) ? S.actor.id : m?.memberIds[0]),
      ) +
      inputField(
        'hours',
        'Години *',
        r.hours ?? 1,
        'number',
        false,
        '',
        'min="0.0001" step="0.0001" required',
      ) +
      inputField(
        'rate',
        'Ставка за годину *',
        r.rate ?? m?.rate ?? '',
        'number',
        false,
        'Підставляється зі справи.',
        'min="0.01" step="0.01" required',
      );
  if (table === 'payments')
    fields =
      (r.matterId
        ? `<div class="calculation-form-context">${esc(m?.number || '')} · ${esc(m?.title || '')}</div><input type="hidden" name="matterId" value="${esc(r.matterId)}">`
        : hearingMatterPicker(S, r.matterId, esc, {
            financial: true,
            repeat: false,
            context: 'bills',
          })) +
      selectField(
        'kind',
        'Тип',
        [
          ['payment', 'Оплата'],
          ['refund', 'Повернення'],
        ],
        r.kind || 'payment',
      ) +
      inputField('date', 'Дата', r.date || today(), 'date') +
      inputField('amount', 'Сума *', r.amount, 'number', false, '', 'min="0.01" step="0.01" required') +
      selectField(
        'currency',
        'Валюта оплати',
        ['UAH', 'USD', 'EUR'],
        r.currency || m?.currency || 'UAH',
      ) +
      inputField(
        'exchangeRate',
        'Курс операції',
        r.exchangeRate || '',
        'number',
        false,
        '',
        'min="0.00000001" step="any"',
      ) +
      `<div class="field calculation-exchange-preview" id="payment-exchange-preview" aria-live="polite"></div>` +
      inputField('description', 'Підстава / примітка', r.description, 'text', true);
  if (table === 'users') fields = userFields(r);
  if (table === 'entities')
    fields =
      inputField('name', 'Назва ФОП / АО *', r.name, 'text', true, '', 'required') +
      inputField('taxId', 'Ідентифікаційний номер', r.taxId) +
      inputField('iban', 'IBAN', r.iban) +
      inputField('bankName', 'Банк', r.bankName) +
      inputField('signatory', 'Підписант', r.signatory) +
      inputField('address', 'Адреса', r.address) +
      `<div class="form-section">Нумерація</div>` +
      inputField('invoicePrefix', 'Префікс рахунків', r.invoicePrefix || 'Р-') +
      inputField(
        'invoiceNext',
        'Наступний номер рахунка',
        r.invoiceNext || 1,
        'number',
        false,
        '',
        'min="1" step="1"',
      ) +
      inputField('actPrefix', 'Префікс актів', r.actPrefix || 'А-') +
      inputField(
        'actNext',
        'Наступний номер акта',
        r.actNext || 1,
        'number',
        false,
        '',
        'min="1" step="1"',
      ) +
      `<div class="form-section">Шаблони оформлення</div>` +
      inputField(
        'invoiceTemplate',
        'Заголовок рахунка',
        r.invoiceTemplate || 'Рахунок на оплату послуг',
        'text',
        true,
      ) +
      inputField(
        'actTemplate',
        'Заголовок акта',
        r.actTemplate || 'Акт наданих правничих послуг',
        'text',
        true,
      ) +
      textareaField('footer', 'Текст після послуг', r.footer || '');
  if (table === 'taskTemplates')
    fields =
      inputField('name', 'Назва шаблону *', r.name, 'text', true, '', 'required') +
      textareaField(
        'items',
        'Завдання | днів від опорної дати',
        (r.items || []).map((x) => `${x.title} | ${x.offset}`).join('\n'),
        6,
      ) +
      `<div class="field full"><span class="hint">Кожен рядок: назва | ціла кількість днів. Наприклад: Підготувати проєкт | 3. Для дати до опорної події використовуйте від’ємне число.</span></div>`;
  if (table === 'enforcements') fields = enforcementUI.fields(r);
  if (table === 'bills') fields = billFields(r, m);
  const title = titles[table]?.[id ? 1 : 0] || 'Запис';
  const footer = `${existing && table === 'bills' && existing.canDelete ? button(icon('trash') + 'Видалити', 'bill-remove', `data-id="${id}"`, 'danger') : ''}${existing && (table !== 'enforcements' || existing.canDelete) && !['users', 'matters', 'bills'].includes(table) ? button(icon('trash') + 'Видалити', 'remove', `data-table="${table}" data-id="${id}"`, 'danger') : ''}<span style="flex:1"></span>${button('Скасувати', 'close-modal')}<button class="btn primary" type="submit" form="record-form">Зберегти${table === 'bills' ? (!id && !r.previousId ? ' чернетки' : ' чернетку') : ''}</button>`;
  if (table === 'matters') {
    $('#workspace').classList.remove('has-sticky-heading');
    $('#workspace').innerHTML =
      head(title, '') +
      `<div class="editor-page matter-editor"><div class="matter-editor-body"><nav class="matter-editor-tabs" role="tablist" aria-label="Розділи справи" aria-orientation="vertical"><button id="matter-tab-main" role="tab" type="button" aria-controls="matter-screen-main" aria-selected="true" tabindex="0" data-matter-screen="main">${icon('matters')}<span>Основні дані</span></button><button id="matter-tab-additional" role="tab" type="button" aria-controls="matter-screen-additional" aria-selected="false" tabindex="-1" data-matter-screen="additional">${icon('document')}<span>Додаткові дані</span></button></nav><div class="matter-editor-scroll"><div class="editor-main"><div id="dialog-error" class="dialog-error" role="alert"></div><form id="record-form" data-table="${table}" novalidate>${fields}</form></div></div></div><div class="editor-footer">${footer}</div></div>`;
    $('#workspace').scrollTop = 0;
    modalConfig = {
      table,
      id,
      record: existing,
      fullPage: true,
      courtSelection: defaults.courtSelection,
    };
    modalDirty = false;
  } else {
    showModal(
      title,
      `<form id="record-form" data-table="${table}" class="${table === 'bills' ? 'bill-record-form' : ''}"><div class="form-grid">${fields}</div></form>`,
      footer,
      table === 'enforcements'
        ? 'wide vp-modal'
        : ['entities', 'bills', 'users'].includes(table)
          ? 'wide'
          : '',
    );
    modalConfig = { table, id, record: existing, inlineMatterClient: r.inlineMatterClient === true };
  }
  if (!id && ['clients', 'matters', 'payments', 'enforcements'].includes(table))
    modalConfig.operationId = crypto.randomUUID();
  const form = $('#record-form');
  if (['hearings', 'meetings'].includes(table)) {
    const eventDates = wireEventDateDefaults(form, { date: defaults.eventDate });
    wireCalendarTimes(form, table, r, eventDates, modalConfig);
  }
  if (
    ['hearings', 'meetings', 'tasks', 'timeEntries', 'payments', 'bills', 'enforcements'].includes(
      table,
    ) &&
    form.querySelector('#hearing-matter-search')
  )
    wireHearingMatterPicker(form, S, esc, {
      required: !['meetings', 'tasks'].includes(table),
      repeat: table === 'hearings',
      financial: ['timeEntries', 'payments', 'bills'].includes(table),
      context: table,
    });
  if (table === 'enforcements') enforcementUI.wire(form, r);
  if (table === 'hearings') courtsUI.wireHearing(form, r);
  if (table === 'matters') {
    wireMatterSuggestions(form, id);
    const updateCriminal = () => {
      const criminal = /криміналь/iu.test(form.elements.area.value);
      const stage = form.elements.stage;
      stage.innerHTML = stageOptionsHTML(
        { area: form.elements.area.value, stage: stage.value },
        S.settings.stages,
        esc,
      );
      for (const name of ['criminalProceedingNumber', 'criminalProceedingDate']) {
        const field = form.elements[name];
        if (field) field.closest('.field').hidden = !criminal && !field.value;
      }
    };
    form.elements.area.addEventListener('change', updateCriminal);
    updateCriminal();
  }

  form.elements.phone?.addEventListener('blur', () => {
    const field = form.elements.phone,
      formatted = formatPhoneList(field.value);
    if (field.value !== formatted) {
      field.value = formatted;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
  });
  if (table === 'payments') officialPaymentRate({ form, api, matter, money, esc, existing: !!id });
  form.elements.dueTime?.addEventListener('input', () => {
    const label = form.querySelector('.task-time-value');
    if (label) label.textContent = form.elements.dueTime.value || 'Додати час';
  });
  form.addEventListener('input', () => (modalDirty = true));
  form.addEventListener('change', () => (modalDirty = true));
  form.addEventListener('submit', saveRecord);
  $('#meeting-people-search')?.addEventListener('input', (e) => {
    const q = e.target.value.toLocaleLowerCase('uk');
    document.querySelectorAll('[data-meeting-person]').forEach((el) => {
      el.hidden = !el.dataset.meetingPerson.includes(q);
    });
  });
  if (table === 'matters') {
    wireClientPicker(form);
    wireMatterScreens();
    courtsUI.wire(form, r, defaults.courtAddition);
  }
  if (table === 'users') {
    const update = () => {
      $('#trainee-access').hidden = form.elements.role.value !== 'trainee';
    };
    form.elements.role.addEventListener('change', update);
    update();
    $('#grant-search').addEventListener('input', () => {
      document
        .querySelectorAll('[data-grant-title]')
        .forEach(
          (row) =>
            (row.hidden = !row.dataset.grantTitle.includes(
              $('#grant-search').value.toLocaleLowerCase('uk'),
            )),
        );
    });
  }
  $('#field-matterId', form)?.addEventListener('change', (e) => {
    const selectedMatter = matter(e.target.value);
    if (!selectedMatter) return;
    if (table === 'timeEntries') {
      const users = $('#field-userId', form);
      users.innerHTML = selectedMatter.memberIds
        .map((id) => `<option value="${id}">${esc(userName(id))}</option>`)
        .join('');
      if (selectedMatter.memberIds.includes(S.actor.id)) users.value = S.actor.id;
      $('#field-rate', form).value = selectedMatter.rate || '';
    }
    if (table === 'payments') $('#field-currency', form).value = selectedMatter.currency;
    if (table === 'bills') {
      const payer = $('#field-clientId', form);
      payer.innerHTML = selectedMatter.clientIds
        .map((id) => `<option value="${id}">${esc(client(id)?.name)}</option>`)
        .join('');
      $('#field-contract', form).value = contractLabel(selectedMatter.resolvedContract || {});
      if (selectedMatter.entityId) $('#field-entityId', form).value = selectedMatter.entityId;
      $('#field-rate', form).value = selectedMatter.rate || '';
      $('#bill-currency').textContent = selectedMatter.currency;
      recalculateBill();
    }
  });
  if (table === 'matters' && $('#field-contractMode', form)) {
    const update = () => {
      const mode = form.elements.contractMode.value;
      for (const name of ['contract', 'contractDate', 'contractPath'])
        form.elements[name].closest('.field').hidden = mode !== 'matter';
      const select = form.elements.contractClientId;
      select.closest('.field').hidden = mode !== 'client';
      const ids = [...form.querySelectorAll('input[name="clientIds"]:checked')].map(
        (input) => input.value,
      );
      const previous = select.value;
      select.innerHTML = ids
        .map((id) => `<option value="${id}">${esc(client(id)?.name)}</option>`)
        .join('');
      select.value = ids.includes(previous) ? previous : ids[0] || '';
    };
    form.addEventListener('change', update);
    update();
  }
  if (table === 'bills') {
    form.addEventListener('input', (event) => {
      if (event.target.matches('[data-service-hours]'))
        event.target.closest('.service-editor').dataset.fixed = 'true';
      recalculateBill();
    });
    form.addEventListener('change', recalculateBill);
    if (!id && !r.previousId) {
      const update = () => {
        const paired = form.elements.kind.value === 'pair';
        $('[form="record-form"]').textContent = paired ? 'Зберегти рахунок і акт' : 'Зберегти чернетку';
        $('#dialog-title').textContent = paired
          ? 'Нові рахунок і акт'
          : form.elements.kind.value === 'act'
            ? 'Новий акт'
            : 'Новий рахунок';
      };
      form.elements.kind.addEventListener('change', update);
      update();
    }
    recalculateBill();
  }
  const focus =
    table === 'matters'
      ? form.querySelector('#form-basic input:not([type=checkbox])')
      : form.querySelector('input:not([type=checkbox]),select,textarea');
  focus?.focus();
}
function userFields(r) {
  const roles = isLeader()
    ? [
        ['lawyer', 'Юрист'],
        ['leader', 'Керівник · адвокат'],
        ['trainee', 'Стажер'],
        ['reception', 'Адміністратор рецепції'],
      ]
    : [
        ['trainee', 'Стажер'],
        ['reception', 'Адміністратор рецепції'],
      ];
  const modules = r.modules || ['dashboard', 'matters', 'tasks', 'contacts'],
    mentor = S.users.find((u) => u.id === (r.creatorId || S.actor.id)),
    grantMatters = S.matters.filter(
      (m) => mentor?.role === 'leader' || m.memberIds.includes(mentor?.id),
    );
  return (
    inputField('name', 'ПІБ *', r.name, 'text', true, '', 'required') +
    inputField('email', 'Електронна пошта', r.email, 'email') +
    selectField('role', 'Роль', roles, r.role || (isLeader() ? 'lawyer' : 'trainee')) +
    inputField('initials', 'Ініціали', r.initials) +
    `<div class="field"><label class="check"><input type="checkbox" name="active" ${r.active !== false ? 'checked' : ''}>Доступ увімкнено</label></div><section id="trainee-access" class="field full"><div class="section-label">Розділи стажера</div><div class="module-checks">${MODULES.filter(
      ([key]) => key !== 'documents' && moduleAllowed(key),
    )
      .map(
        ([key, label]) =>
          `<label class="check"><input type="checkbox" name="modules" value="${key}" ${modules.includes(key) ? 'checked' : ''}>${label}</label>`,
      )
      .join(
        '',
      )}</div><div class="section-label">Доступ до справ</div><input id="grant-search" type="search" placeholder="Знайти справу" aria-label="Пошук справ для стажера"><div class="grant-list">${
      grantMatters
        .map((m) => {
          const grant = r.matterAccess?.find((g) => g.matterId === m.id);
          return `<div class="grant-row" data-grant-id="${m.id}" data-grant-title="${esc((m.number + ' ' + m.title).toLocaleLowerCase('uk'))}"><label class="check"><input type="checkbox" data-grant-view ${grant ? 'checked' : ''}><span>${esc(m.number)} · ${esc(m.title)}</span></label><label class="check"><input type="checkbox" data-grant-write ${grant?.write ? 'checked' : ''}>Редагування</label>${m.canFinance ? `<label class="check"><input type="checkbox" data-grant-finance ${grant?.finance ? 'checked' : ''}>Розрахунки</label>` : grant?.finance ? '<input type="checkbox" data-grant-finance checked hidden>' : ''}</div>`;
        })
        .join('') || '<p class="small muted">Доступних справ поки немає.</p>'
    }</div></section><div class="field full small muted">Для входу адміністратор має додати код профілю й окремий ключ до налаштувань сервера.</div>`
  );
}
function serviceEditor(service, index) {
  return `<div class="service-editor" data-fixed="${service.fixed ? 'true' : 'false'}"><div class="field"><label>Послуга</label><input data-service-description aria-label="Послуга ${index + 1}" value="${esc(service.description || '')}" required></div><div class="service-hours-controls" hidden><div class="field"><label>Години</label><input data-service-hours type="number" min="0" step="any" aria-label="Години послуги ${index + 1}" value="${service.hours || 0}"></div><button type="button" class="btn service-auto" data-action="service-auto" aria-label="Автоматично розподілити години послуги ${index + 1}">Авто</button></div>${ib('close', 'remove-line', '', 'Прибрати послугу')}</div>`;
}
function billFields(r, m) {
  const rates = [...new Set((r.lines || []).map((line) => Number(line.rate)))],
    rate = r.rate ?? (rates.length === 1 ? rates[0] : m?.rate) ?? '';
  const services =
    r.services ||
    (r.lines?.length
      ? r.lines.map((line) => ({ description: line.description, fixed: false, hours: 0 }))
      : [{ description: 'Правнича допомога за договором' }]);
  return (
    hearingMatterPicker(S, r.matterId || '', esc, { financial: true, repeat: false, context: 'bills' }) +
    `<div id="bill-context" class="bill-context field full" aria-live="polite"></div>` +
    selectField(
      'kind',
      'Документи',
      r.pairedBillId
        ? [[r.kind, r.kind === 'act' ? 'Акт' : 'Рахунок']]
        : [
            ...(!r.id && !r.previousId ? [['pair', 'Рахунок і акт']] : []),
            ['invoice', 'Рахунок'],
            ['act', 'Акт'],
          ],
      r.kind || 'pair',
    ) +
    inputField('date', 'Дата документа', r.date || today(), 'date') +
    selectField(
      'entityId',
      'Отримувач · ФОП / АО',
      S.entities.map((e) => [e.id, e.name]),
      r.entityId || m?.entityId || S.entities[0]?.id,
    ) +
    selectField(
      'clientId',
      'Платник',
      (m?.clientIds || []).map((id) => [id, client(id)?.name]),
      r.clientId || m?.clientIds[0],
    ) +
    inputField('contract', 'Договір', r.contract ?? contractLabel(m?.resolvedContract || {})) +
    inputField('period', 'Період надання послуг', r.period || '') +
    `<input type="hidden" name="calculationMode" value="total"><div class="form-section">Загальний розрахунок</div><div class="bill-calculation-grid field full">${inputField('rate', 'Ставка за 1 годину *', rate, 'number', false, '', 'min="0.01" step="0.01" required')}${inputField('amount', 'Загальна сума *', r.amount ?? r.total ?? '', 'number', false, '', 'min="0" step="0.01" required')}${inputField('totalHours', 'Кількість годин', '—', 'text', false, '', 'readonly tabindex="-1"')}</div><div class="form-section">Послуги</div><div class="field full"><div id="bill-services">${services.map(serviceEditor).join('')}</div><div class="actions">${button(icon('plus') + 'Додати послугу', 'add-line')}${button('Підставити назви робіт', 'bill-time')}</div><label class="check distribution-switch"><input name="distributeHours" type="checkbox" ${r.distributeHours ? 'checked' : ''}>Розподілити години між послугами</label><div id="bill-distribution" class="hint" hidden></div><div class="bill-total"><span>Разом, <span id="bill-currency">${esc(m?.currency || 'UAH')}</span></span><strong id="bill-total" class="num">—</strong><span id="bill-total-words" class="bill-total-words"></span></div></div>` +
    (r.previousId ? `<input type="hidden" name="previousId" value="${esc(r.previousId)}">` : '')
  );
}
function getServices() {
  return [...document.querySelectorAll('#bill-services .service-editor')].map((row) => ({
    description: row.querySelector('[data-service-description]').value,
    fixed: row.dataset.fixed === 'true',
    hours: Number(row.querySelector('[data-service-hours]').value),
  }));
}
function reportDialog(scope, id) {
  const isClient = scope === 'client',
    context = { scope, id, preview: null, revision: 0 };
  const selections = REPORT_SECTIONS.map(
    ([name, label, defaultMatter]) =>
      `<label class="check"><input name="${name}" type="checkbox" ${!isClient && defaultMatter ? 'checked' : ''}>${esc(label)}</label>`,
  ).join('');
  showModal(
    isClient ? 'Зведений звіт для клієнта' : 'Звіт по справі',
    `<form id="report-form"><div class="form-grid">
  ${inputField('from', 'Початок періоду', '', 'date')}${inputField('to', 'Кінець періоду', '', 'date')}
  <div class="field full"><span class="hint">Порожні дати охоплюють увесь період. Стан справ і залишок беруться на дату формування.</span></div>
  <fieldset class="field full report-sections"><legend>Склад звіту</legend>
  ${isClient ? '<p class="small muted">Типовий звіт містить назву клієнта, перелік його справ і поточні стадії. Додайте розділи, які можна передати клієнту.</p>' : ''}
  <div class="form-grid">${selections}</div></fieldset></div></form><div id="report-preview" class="section-gap"></div><div id="report-saved" class="section-gap"></div>`,
    button('Закрити', 'close-modal') +
      button('Попередній перегляд', 'report-preview', '', 'primary') +
      button('Друк / PDF', 'print-report', 'disabled') +
      button(icon('download') + 'Зберегти HTML', 'report-generate', 'disabled'),
    'wide',
  );
  modalConfig = { reportContext: context };
  $('#report-form').addEventListener('change', () => {
    context.revision++;
    resetReportPreview(context);
  });
}
function resetReportPreview(context) {
  context.preview = null;
  $('[data-action="report-generate"]').disabled = true;
  $('[data-action="print-report"]').disabled = true;
  $('#report-saved').innerHTML = '';
  $('#report-preview').innerHTML = '';
  if (modalConfig.blobURL) {
    URL.revokeObjectURL(modalConfig.blobURL);
    delete modalConfig.blobURL;
  }
}
function reportOptions(context) {
  const form = $('#report-form');
  return {
    scope: context.scope,
    id: context.id,
    from: form.elements.from.value,
    to: form.elements.to.value,
    ...Object.fromEntries(REPORT_SECTIONS.map(([name]) => [name, form.elements[name].checked])),
  };
}
function recalculateBill() {
  const form = $('#record-form');
  if (form?.dataset.table !== 'bills') return;
  const selectedCase = matter(form.elements.matterId.value),
    context = $('#bill-context');
  if (context)
    context.textContent = selectedCase
      ? [
          selectedCase.number + ' · ' + selectedCase.title,
          client(form.elements.clientId.value)?.name,
          S.entities.find((e) => e.id === form.elements.entityId.value)?.name,
        ]
          .filter(Boolean)
          .join(' → ')
      : 'Оберіть справу для рахунка й акта.';
  const currency = selectedCase?.currency || 'UAH',
    rate = Number(form.elements.rate.value),
    rawAmount = form.elements.amount.value,
    total = roundMoney(rawAmount);
  const valid =
    rawAmount !== '' && Number.isFinite(total) && total >= 0 && Number.isFinite(rate) && rate > 0;
  form.elements.totalHours.value = valid ? hoursLabel(total, rate) : '—';
  $('#bill-total').textContent = rawAmount !== '' ? money(total, currency) : '—';
  $('#bill-currency').textContent = currency;
  let words = '';
  if (valid)
    try {
      words = '(' + amountInWords(total, currency) + ')';
    } catch {}
  $('#bill-total-words').textContent = words;
  const enabled = form.elements.distributeHours.checked,
    rows = [...form.querySelectorAll('.service-editor')],
    status = $('#bill-distribution');
  status.hidden = !enabled;
  rows.forEach((row) => {
    row.classList.toggle('distributing', enabled);
    row.querySelector('.service-hours-controls').hidden = !enabled;
    row.querySelector('[data-service-hours]').disabled = !enabled;
    row.querySelector('.service-auto').classList.toggle('active', row.dataset.fixed !== 'true');
  });
  status.textContent = '';
  status.classList.remove('overdue');
  if (enabled && valid) {
    try {
      const calculated = allocateServiceHours(getServices(), total, rate);
      rows.forEach((row, index) => {
        if (row.dataset.fixed !== 'true')
          row.querySelector('[data-service-hours]').value = calculated[index].hours;
      });
      status.textContent = 'Разом розподілено: ' + hoursLabel(total, rate) + ' год';
    } catch (error) {
      status.textContent = error.message;
      status.classList.add('overdue');
    }
  }
}

function wireCalendarTimes(form, table, record, eventDates, config) {
  const min = (table === 'meetings' ? 15 : 30) * 60000,
    { start, end } = form.elements;
  const saved = (config.calendarInstants = { start: record.start, end: record.end });
  let duration = Math.max(
    min,
    calendarEventInstant(record.end) - calendarEventInstant(record.start) || min,
  );
  start.addEventListener('change', () => {
    if (!start.value) return;
    const original = calendarInputTimestamp(start.value, saved.start);
    saved.start = original;
    saved.end = new Date(Date.parse(original) + duration).toISOString();
    end.value = calendarWallTime(saved.end);
    eventDates.sync(end);
    modalDirty = true;
  });
  end.addEventListener('change', () => {
    if (!start.value || !end.value) return;
    const ending = calendarInputTimestamp(end.value, saved.end);
    const delta = Date.parse(ending) - Date.parse(calendarInputTimestamp(start.value, saved.start));
    saved.end = ending;
    if (delta >= min) duration = delta;
    modalDirty = true;
  });
}

async function saveRecord(e) {
  e.preventDefault();
  const form = e.target,
    table = form.dataset.table;
  const config = modalConfig;
  if (table === 'matters') {
    const invalid = [...form.elements].find((el) => el.willValidate && !el.checkValidity());
    if (invalid) {
      const panel = invalid.closest('.matter-editor-screen');
      if (panel) selectMatterScreen(panel.id.replace('matter-screen-', ''));
      invalid.scrollIntoView({ block: 'nearest' });
      invalid.reportValidity();
      return;
    }
    if (!form.querySelector('input[name=clientIds]:checked')) {
      selectMatterScreen('main');
      dialogError(new Error('Оберіть хоча б одного клієнта.'));
      return;
    }
  }
  const fd = new FormData(form);
  const data = Object.fromEntries(fd.entries());
  if (table === 'matters') {
    courtsUI.collect(form, data, config.record);
    data.clientIds = fd.getAll('clientIds');
    data.memberIds =
      config.record && !config.record.canManageTeam ? config.record.memberIds : fd.getAll('memberIds');
  }
  if (table === 'enforcements') enforcementUI.collect(data, config.record);
  if (table === 'documents') data.financial = fd.has('financial');
  if (table === 'users') {
    data.active = fd.has('active');
    data.modules = fd.getAll('modules');
    data.matterAccess = [...form.querySelectorAll('[data-grant-id]')]
      .filter((row) => row.querySelector('[data-grant-view]').checked)
      .map((row) => ({
        matterId: row.dataset.grantId,
        write: row.querySelector('[data-grant-write]').checked,
        finance: row.querySelector('[data-grant-finance]')?.checked === true,
      }));
  }
  if (table === 'taskTemplates')
    data.items = String(data.items || '')
      .split('\n')
      .filter((x) => x.trim())
      .map((line) => {
        const parts = line.split('|');
        return { title: parts.slice(0, -1).join('|').trim(), offset: Number(parts.at(-1).trim()) };
      });
  if (table === 'meetings') data.participantIds = fd.getAll('participantIds');
  if (table === 'hearings' || table === 'meetings') {
    try {
      const saved = config.calendarInstants || {};
      data.start = calendarInputTimestamp(data.start, saved.start);
      data.end = calendarInputTimestamp(data.end, saved.end);
    } catch (error) {
      dialogError(error);
      return;
    }
    if (config.record?.restricted) {
      delete data.title;
      delete data.notes;
      delete data.matterId;
    }
  }
  if (table === 'bills') {
    data.services = getServices();
    data.distributeHours = fd.has('distributeHours');
    data.timeIds = config.timeIds || config.record?.timeIds || [];
    delete data.totalHours;
  }
  const payload = {
    type: table === 'bills' && !config.id && data.kind === 'pair' ? 'createBillPair' : 'save',
    table,
    id: config.id || undefined,
    version: config.record?.version,
    operationId: config.operationId,
    allowPossibleDuplicate: config.allowPossibleDuplicate === true,
    data,
  };
  if (table === 'matters' && config.courtSelection) payload.courtSelection = config.courtSelection;
  const submit = document.querySelector('[form="record-form"]');
  if (submit) submit.disabled = true;
  try {
    let result;
    try {
      result = await command(payload);
    } catch (err) {
      if (config.inlineMatterClient && ['POSSIBLE_DUPLICATE', 'DUPLICATE'].includes(err.code)) {
        dialogError(err);
        const matches =
          err.details.clients ||
          S.clients.filter(
            (c) =>
              c.taxId &&
              String(c.taxId).replace(/[\s()+-]/g, '') ===
                String(data.taxId || '').replace(/[\s()+-]/g, ''),
          );
        $('#error-message').insertAdjacentHTML(
          'beforeend',
          matches
            .map(
              (c) =>
                `<div class="duplicate-candidate"><strong>${esc(c.name)}</strong>${button('Вибрати цього клієнта', 'matter-existing-client', `data-id="${esc(c.id)}"`)}</div>`,
            )
            .join('') +
            (err.code === 'POSSIBLE_DUPLICATE'
              ? button('Це інша особа — створити окремо', 'matter-confirm-client', '', 'link')
              : ''),
        );
        return;
      }
      if (
        err.code === 'POSSIBLE_DUPLICATE' &&
        window.confirm(
          err.message +
            '\n' +
            (err.details.clients || []).map((x) => x.name).join('\n') +
            '\n\nЦе інша особа — зберегти окрему картку?',
        )
      )
        result = await command({ ...payload, allowPossibleDuplicate: true });
      else if (err.code === 'MATTER_POSSIBLE_DUPLICATE') {
        const reason = await reviewMatterDuplicate(err);
        if (!reason) return;
        result = await command({
          ...payload,
          duplicateReview: { revision: err.details.revision, reason },
        });
      } else if (err.code === 'PERSON_CONFLICT' && window.confirm(err.message))
        result = await command({ ...payload, confirmPersonConflict: true });
      else throw err;
    }
    if (config.inlineMatterClient) {
      selectClientForMatter(result.id);
      toast('Клієнта додано й вибрано.');
      return;
    }
    closeModal(true);
    if (table === 'enforcements' && route === 'enforcements' && !config.id) {
      tab = 'all';
      query = '';
      pageNumber = 0;
    }
    if (table === 'matters' && !config.id) {
      route = 'matters';
      selected = null;
      detailTab = 'overview';
      tab = 'all';
      query = '';
      areaFilter = '';
      pageNumber = 0;
      sortKey = '';
      Object.assign(listPreferences.matters, {
        lawyer: '',
        order: 'newest',
        stage: '',
        responsible: '',
        client: '',
      });
    }
    render();
    toast(
      payload.courtSelection
        ? 'Справу додано до спільної бази.'
        : payload.type === 'createBillPair'
          ? 'Створено рахунок і акт.'
          : 'Збережено.',
    );
  } catch (err) {
    if (err.code === 'MATTER_DUPLICATE' || err.code === 'MATTER_POSSIBLE_DUPLICATE')
      matterDuplicateError(err);
    else dialogError(err);
  } finally {
    if (submit) submit.disabled = false;
  }
}
function eventDetail(table, id) {
  const e = S[table].find((x) => x.id === id);
  if (!e || !moduleAllowed(table)) return;
  const hearing = table === 'hearings';
  const fields = hearing
    ? `<dt>Адвокат</dt><dd>${esc(userName(e.advocateId))}</dd>${Object.hasOwn(e, 'court') || !e.restricted ? `<dt>Суд</dt><dd>${esc(courtLabel(e) || '—')}</dd>` : ''}${!e.restricted ? `<dt>Місце участі</dt><dd>${esc(e.location || '—')}</dd>${e.matterId ? '<dt>Справа</dt><dd>' + esc(matter(e.matterId)?.number) + ' · ' + esc(matter(e.matterId)?.title) + '</dd>' : ''}` : ''}`
    : `<dt>Приміщення</dt><dd>${esc(e.room)}</dd><dt>Учасники</dt><dd>${esc(e.participants)}</dd><dt>Запланував</dt><dd>${esc(userName(e.creatorId))}</dd>${e.matterId ? `<dt>Справа</dt><dd>${esc(matter(e.matterId)?.number)}</dd>` : ''}`;
  showModal(
    hearing ? 'Засідання' : e.title || 'Офісна зустріч',
    `<dl class="definition"><dt>Дата</dt><dd>${calendarDateLabel(e.start)}</dd><dt>Час за Києвом</dt><dd>${calendarTime(e.start)}${e.automatic ? '' : '–' + calendarTime(e.end)}</dd>${fields}${e.automatic ? courtFields(e) : ''}</dl>${e.notes ? '<div class="divider"></div><p class="note-content">' + esc(e.notes) + '</p>' : ''}`,
    `${(hearing ? e.canDelete : e.canEdit) ? button(icon('trash') + 'Видалити', 'remove', `data-table="${table}" data-id="${id}"`, 'danger') : ''}<span style="flex:1"></span>${button('Закрити', 'close-modal')}${e.canEdit ? button(icon('edit') + 'Редагувати', 'edit', `data-table="${table}" data-id="${id}"`, 'primary') : ''}`,
  );
}
async function billDetail(id) {
  const b = S.bills.find((x) => x.id === id);
  if (!b) return;
  const paired = S.bills.find((x) => x.id === b.pairedBillId);
  if (modalConfig?.blobURL) URL.revokeObjectURL(modalConfig.blobURL);
  const html = await api('previewBill', id);
  const blobURL = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  showModal(
    `${b.kind === 'act' ? 'Акт' : 'Рахунок'} ${b.number || '· чернетка'}`,
    `${
      paired
        ? `<div class="paired-bill-tabs segmented" aria-label="Пов’язані документи">${[b, paired]
            .sort((a, b) => (a.kind === 'invoice' ? -1 : 1))
            .map(
              (document) =>
                `<button type="button" class="${document.id === id ? 'active' : ''}" data-action="bill-detail" data-id="${document.id}" aria-pressed="${document.id === id}">${document.kind === 'act' ? 'Акт' : 'Рахунок'}${document.number ? ' · ' + esc(document.number) : ''}</button>`,
            )
            .join('')}</div>`
        : ''
    }<iframe class="bill-preview" sandbox="" title="Попередній перегляд документа" src="${blobURL}"></iframe>`,
    `${b.canDelete ? button(icon('trash') + 'Видалити', 'bill-remove', `data-id="${id}"`, 'danger') : ''}${b.status === 'Чернетка' ? button('Редагувати', 'edit', `data-table="bills" data-id="${id}"`) : button('Нова версія', 'bill-version', `data-id="${id}"`)}${b.status === 'Чернетка' ? button('Затвердити', 'approve-bill', `data-id="${id}"`, 'primary') : ''}${button('Друк / PDF', 'print-bill', `data-id="${id}"`)}`,
    'wide',
  );
  modalConfig = { blobURL };
}
function templateDialog(defaults = {}) {
  if (!S.taskTemplates.length) {
    showModal(
      'Шаблони завдань',
      compactEmpty(
        'Ще немає шаблонів. Створіть набір типових завдань, щоб додавати його до справи за один раз.',
      ),
      button('Закрити', 'close-modal') + button('Створити шаблон', 'task-templates', '', 'primary'),
    );
    return;
  }
  showModal(
    'Застосувати список завдань',
    `<form id="template-form"><div class="form-grid">${selectField(
      'templateId',
      'Шаблон',
      S.taskTemplates.map((t) => [t.id, t.name]),
      defaults.templateId || S.taskTemplates[0]?.id,
      true,
    )}${hearingMatterPicker(S, defaults.matterId || '', esc, { repeat: false, context: 'tasks' })}${taskAssigneeField({ assigneeId: S.actor.id })}${taskPriorityField()}${inputField('date', 'Опорна дата', today(), 'date')}<div class="field full" id="template-preview"></div></div></form>`,
    `${button('Керувати шаблонами', 'task-templates', '', 'link')}${button('Скасувати', 'close-modal')}<button class="btn primary" form="template-form" type="submit">Додати завдання</button>`,
  );
  const form = $('#template-form');
  wireHearingMatterPicker(form, S, esc, { repeat: false, context: 'tasks' });
  const preview = () => {
    const t = S.taskTemplates.find((x) => x.id === form.elements.templateId.value);
    const day = form.elements.date.value;
    $('#template-preview').innerHTML = `<span class="hint">Буде додано:</span>${(t?.items || [])
      .map((x) => {
        return `<div class="small">${esc(x.title)} · ${day ? dateLabel(shiftDate(day, Number(x.offset))) : '—'}</div>`;
      })
      .join('')}`;
  };
  form.addEventListener('change', preview);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await command({ type: 'applyTemplate', data: Object.fromEntries(new FormData(form)) });
      closeModal(true);
      render();
      toast('Список завдань додано до справи.');
    } catch (err) {
      dialogError(err);
    }
  });
  preview();
}
async function importDialog() {
  const csv = await api('importCSV');
  if (!csv) return;
  let report = null;
  const mappingOptions = [['', 'Не імпортувати'], ...csv.headers.map((x) => [x, x])];
  let table = 'clients';
  const specs = {
    clients: [
      ['name', 'ПІБ / назва *'],
      ['phone', 'Телефон'],
      ['email', 'Електронна пошта'],
      ['taxId', 'Ідентифікатор'],
      ['address', 'Адреса'],
    ],
    matters: [
      ['title', 'Назва справи *'],
      ['clientName', 'ПІБ / назва клієнта *'],
      ['courtNumber', 'Судовий номер'],
      ['description', 'Опис'],
      ['area', 'Напрям'],
    ],
  };
  showModal(
    'Імпорт · ' + csv.name,
    `<div class="editor-note">${csv.rows.length} рядків. Перший крок — перевірка. Дані запишуться лише після окремого натискання «Імпортувати».</div>${selectField(
      'import-table',
      'Що імпортуємо',
      [
        ['clients', 'Клієнти'],
        ['matters', 'Справи'],
      ],
      table,
      true,
    )}<div id="mapping-fields" class="section-gap"></div><div id="import-report"></div>`,
    `${button('Скасувати', 'close-modal')}${button('Перевірити рядки', 'import-preview', '', 'primary')}${button('Імпортувати', 'import-confirm', 'disabled')}`,
    'wide',
  );
  const fill = () => {
    report = null;
    table = $('#field-import-table').value;
    $('#mapping-fields').innerHTML = specs[table]
      .map(
        ([field, label]) =>
          `<div class="mapping-row"><label for="map-${field}">${label}</label><select id="map-${field}" data-mapping="${field}">${mappingOptions.map(([value, l]) => `<option value="${esc(value)}" ${value === field ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`,
      )
      .join('');
    $('#import-report').innerHTML = '';
    $('[data-action="import-confirm"]').disabled = true;
  };
  $('#field-import-table').addEventListener('change', fill);
  fill();
  $('#mapping-fields').addEventListener('change', () => {
    report = null;
    $('[data-action="import-confirm"]').disabled = true;
  });
  modalConfig = {
    importContext: {
      csv,
      getTable: () => table,
      getMapping: () =>
        Object.fromEntries(
          [...document.querySelectorAll('[data-mapping]')].map((x) => [x.dataset.mapping, x.value]),
        ),
      setReport: (r) => (report = r),
      getReport: () => report,
    },
  };
}
async function handleAction(action, d, element) {
  if (action.startsWith('ct-')) return courtsUI.handle(action, d, element);
  if (action === 'profiles') {
    settingsTab = 'profile';
    return go('settings');
  }
  if (action === 'sign-out') {
    await notes.flush();
    if (await matterNotes.flush()) signOut();
    return;
  }
  if (await pulseUI.handle(action, d, () => refreshWorkspace())) return;
  if (await calculationsUI.handle(action, d, element)) return;
  if (await lexUI.handle(action, d, element)) return;
  if (action === 'notifications') lexUI.close();
  if (action === 'dashboard-tasks-all') {
    taskScope = 'mine';
    await go('tasks');
    return;
  }
  if (action === 'tasks-scope-all') {
    taskScope = isLeader() ? 'team' : 'all';
    refreshWorkspace();
    return;
  }
  if (action === 'board-more-stages') {
    boardExpandedStages = !boardExpandedStages;
    refreshWorkspace();
    return;
  }
  if (action === 'copy-contact') {
    await api('copyContactField', { table: d.table, id: d.id, field: d.field, value: d.value });
    toast(d.field === 'phone' ? 'Номер скопійовано.' : 'Адресу скопійовано.');
    return;
  }
  if (await roadmapUI.handle(action, d)) return;
  if (route === 'dashboard' && (await dashboardUI.handle(action, d))) return;
  if (route === 'dashboard' && action === 'dashboard-scope') {
    if (dashboardUI.editing()) return;
    const actor = S.actor.id;
    openDayScope(S, {
      button,
      icon,
      esc,
      showModal,
      report: dialogError,
      commit: async (scope, root) => {
        if (S?.actor.id !== actor || !root.isConnected) return;
        const saved = await api('saveDashboardLayout', { ...S.dashboardLayout, scope });
        if (S?.actor.id !== actor) return;
        S.dashboardLayout = saved;
        if (root.isConnected) closeModal(true);
        if (route === 'dashboard') {
          refreshWorkspace();
          $('.day-scope-trigger')?.focus({ preventScroll: true });
          toast('Фільтр «Мого дня» збережено.');
        }
      },
    });
    modalConfig = { dayScope: true };
    return;
  }
  if (route === 'dashboard' && action === 'dashboard-book') {
    const defaults = dashboardBooking(S, dashboardUI, Number(d.start));
    if (defaults) openEditor('meetings', null, defaults);
    else {
      refreshWorkspace();
      toast('Час або кімната вже недоступні. Виберіть інший проміжок.', true);
    }
    return;
  }
  if (route === 'dashboard' && action === 'dashboard-view-task') {
    await go('tasks', null, { taskId: d.id, resetList: true });
    return;
  }
  if (action === 'dashboard-links') {
    dashboardUI.openLinks();
    return;
  }
  if (action === 'dashboard-reminders') {
    notificationCenter.show?.();
    return;
  }
  if (action === 'dashboard-matters-all') {
    listPreferences.matters = {
      order: 'updated',
      year: '',
      stage: '',
      responsible: '',
      client: '',
      open: false,
    };
    await go('matters');
    tab = 'all';
    refreshWorkspace();
    return;
  }
  if (route === 'notes' && action !== 'close-modal') await notes.flush();
  if (action === 'new-note') {
    await go('notes');
    await notes.newNote();
    return;
  }
  if (action === 'open-note') {
    await go('notes');
    await notes.open(d.id);
    return;
  }
  if (action === 'new-personal-link' || action === 'edit-personal-link') {
    personalLinkDialog(d.id);
    return;
  }
  if (action === 'remove-personal-link') {
    if (!window.confirm('Прибрати це посилання з головного екрана?')) return;
    S = await api('removePersonalLink', d.id);
    render();
    return;
  }
  if (action === 'open-personal-link') {
    element.disabled = true;
    try {
      await api('openPersonalLink', d.id);
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'open-service') {
    element.disabled = true;
    try {
      await api('openService', d.service);
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'copy-criminal') {
    await api('copyCriminalProceedingNumber', d.id);
    toast('Номер КП скопійовано.');
    return;
  }
  if (action === 'copy-court') {
    await api('copyCourtNumber', d.id);
    toast('Судовий номер скопійовано.');
    return;
  }

  if (action === 'contact-detail') {
    contactDetail(d.id);
    return;
  }
  if (action === 'billing-templates') {
    billingTemplates();
    return;
  }
  if (action === 'review-duplicate') return;
  if (action === 'duplicate-open') {
    if (!closeModal()) return;
    dismissError();
    await go('matters', d.id);
    return;
  }
  if (action === 'duplicate-restore') {
    if (!window.confirm('Відновити наявну справу з кошика?')) return;
    await command({ type: 'restore', id: d.id });
    closeModal(true);
    dismissError();
    route = 'matters';
    selected = null;
    render();
    return;
  }
  if (action === 'dismiss-error') {
    dismissError();
    return;
  }
  if (action === 'court-source') {
    await api('openCourtSource');
    return;
  }
  if (action === 'rose-toggle' || action === 'rose-remove') {
    if (route === 'hearings' && S.actor.role !== 'reception')
      roseGlasses.toggle(S.actor.id, refreshWorkspace, action === 'rose-remove');
    return;
  }
  if (action === 'calendar-room') {
    await chooseCalendarFilter('meetings', d.room);
    return;
  }
  if (!S) return;
  if (action === 'nav') {
    if (modalConfig?.fullPage && !closeModal()) return;
    const fresh = Boolean(element.closest('.dashboard-heading,.day-widget-grid'));
    await go(d.route, null, { resumeList: !fresh, resetList: fresh, sourceElement: element });
    return;
  }
  if (action === 'record-back') {
    await backToSource();
    return;
  }
  if (action === 'client-scope') {
    if (!['mine', 'all'].includes(d.scope)) return;
    listPreferences.clients.scope = d.scope;
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'list-filters') {
    const open = !listPreferences[route].open;
    for (const prefs of Object.values(listPreferences)) prefs.open = false;
    listPreferences[route].open = open;
    refreshWorkspace();
    return;
  }
  if (action === 'close-list-filters') {
    closeListFilters(true);
    return;
  }
  if (action === 'reset-list-filters') {
    const prefs = listPreferences[route];
    Object.keys(prefs)
      .filter((k) => !['order', 'open', 'scope'].includes(k))
      .forEach((k) => (prefs[k] = ''));
    areaFilter = '';
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'matter-new-client') {
    const search = $('#client-search');
    const name = search?.value.trim() || '';
    openEditor('clients', null, {
      inlineMatterClient: true,
      name,
      kind: /^(?:ТОВ|АТ|ПАТ|ПрАТ|ПП|ТзОВ|ДП|КП|ОСББ|ГО|БФ)\s/iu.test(name) ? 'company' : 'person',
    });
    $('[form=record-form][type=submit]').textContent = 'Додати і вибрати';
    return;
  }
  if (action === 'matter-existing-client') {
    dismissError();
    selectClientForMatter(d.id);
    toast('Наявного клієнта вибрано.');
    return;
  }
  if (action === 'matter-confirm-client') {
    dismissError();
    modalConfig.allowPossibleDuplicate = true;
    $('#record-form').requestSubmit();
    return;
  }
  if (action === 'matter-suggestion') {
    const el = $('#record-form')?.elements[d.field];
    if (el) {
      el.value = d.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      el.focus();
      formSuggestionClose(el);
      modalDirty = true;
    }
    return;
  }
  if (action === 'toggle-nav') {
    navExpanded = !navExpanded;
    render();
    return;
  }
  if (action === 'board-toggle-stages') {
    boardExpandedStages = !boardExpandedStages;
    refreshWorkspace();
    $('[data-action=board-toggle-stages]')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'enforcement-detail') {
    enforcementUI.detail(d.id);
    return;
  }
  if (action === 'enforcement-matter') {
    closeModal(true);
    if (route === 'matters' && selected === d.id) {
      detailTab = 'overview';
      refreshWorkspace();
    } else await go('matters', d.id);
    return;
  }
  if (action === 'open-matter') {
    await go('matters', d.id, { sourceElement: element });
    return;
  }
  if (action === 'open-client') {
    await go('clients', d.id, { sourceElement: element });
    return;
  }
  if (action === 'clear-task-search' && route === 'tasks') {
    query = '';
    pageNumber = 0;
    completedTaskSelection.clear();
    refreshWorkspace('list-search');
    return;
  }
  if (action === 'task-scope') {
    const allowed = [
      'mine',
      ...(isLeader()
        ? [
            'team',
            ...matterTeamLawyers(S)
              .filter((u) => u.id !== S.actor.id)
              .map((u) => u.id),
          ]
        : ['all']),
    ];
    if (!allowed.includes(d.scope)) return;
    taskScope = d.scope;
    completedTaskSelection.clear();
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'matter-favorite') {
    element.disabled = true;
    try {
      S = await api('setMatterFavorite', { id: d.id, favorite: !S.favoriteMatterIds?.includes(d.id) });
      refreshWorkspace();
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'matter-team-lawyer') {
    if (!matterTeamLawyers(S).some((u) => u.id === d.id)) return;
    listPreferences.matters.lawyer = listPreferences.matters.lawyer === d.id ? '' : d.id;
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'task-window' && route === 'tasks' && workFilters.includes(d.value)) {
    taskWindow = taskWindow === d.value ? '' : d.value;
    tab = 'open';
    completedTaskSelection.clear();
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'tab') {
    if (route === 'tasks') taskWindow = '';
    completedTaskSelection.clear();
    tab = d.value;
    pageNumber = 0;
    refreshWorkspace();
    return;
  }
  if (action === 'detail-tab') {
    if (!(await matterNotes.flush())) {
      toast('Нотатки справи ще не збережено.', true);
      return;
    }
    detailTab = d.value;
    refreshWorkspace();
    if (route === 'matters' && selected) {
      const targets = {
        tasks: 'case-activity-tasks',
        calendar: 'case-activity-events',
        'hearing-history': 'case-hearing-history',
      };
      const section = document.getElementById(targets[d.value]);
      section?.scrollIntoView({ block: 'nearest' });
      if (d.value === 'hearing-history')
        section?.querySelector('summary')?.focus({ preventScroll: true });
    }
    return;
  }
  if (action === 'settings-tab') {
    settingsTab = d.value;
    refreshWorkspace();
    return;
  }
  if (action === 'sort') {
    sortAsc = sortKey === d.key ? !sortAsc : true;
    sortKey = d.key;
    refreshWorkspace();
    return;
  }
  if (action === 'page-prev') {
    pageNumber = Math.max(0, pageNumber - 1);
    refreshWorkspace();
    return;
  }
  if (action === 'page-next') {
    pageNumber = Math.min(Number(d.max) - 1, pageNumber + 1);
    refreshWorkspace();
    return;
  }
  if (action === 'close-modal') {
    closeModal();
    return;
  }
  if (action === 'create-menu') {
    menuOpen = !menuOpen;
    $('.create-button')?.setAttribute('aria-expanded', String(menuOpen));
    $('.popup-menu')?.remove();
    if (menuOpen) {
      const menu = document.createElement('div');
      menu.id = 'create-menu';
      menu.setAttribute('role', 'group');
      menu.setAttribute('aria-label', 'Створити запис');
      menu.className = 'popup-menu';
      menu.innerHTML = [
        ['client', 'clients', 'Клієнт'],
        ['matter', 'matters', 'Справа'],
        ['hearing', 'calendar', 'Засідання'],
        ['meeting', 'office', 'Зустріч'],
        ['task', 'tasks', 'Завдання'],
        ['bill', 'bill', 'Рахунок і акт'],
        ['note', 'document', 'Нотатка'],
      ]
        .filter(
          ([name]) =>
            moduleAllowed(
              {
                client: 'clients',
                matter: 'matters',
                hearing: 'hearings',
                meeting: 'meetings',
                task: 'tasks',
                bill: 'bills',
                note: 'notes',
              }[name],
            ) && !(S.actor.role === 'trainee' && name === 'matter'),
        )
        .map(([name, i, label]) => `<button data-action="new-${name}">${icon(i)}${label}</button>`)
        .join('');
      $('.create-menu-anchor').append(menu);
    }
    return;
  }
  if (action === 'edit') {
    closeModal(true);
    openEditor(d.table, d.id);
    return;
  }
  const newTables = {
    'new-enforcement': 'enforcements',
    'new-contact': 'contacts',
    'new-client': 'clients',
    'new-matter': 'matters',
    'new-hearing': 'hearings',
    'new-meeting': 'meetings',
    'new-task': 'tasks',
    'new-time': 'timeEntries',
    'new-payment': 'payments',
    'new-bill': 'bills',
    'new-user': 'users',
    'new-entity': 'entities',
    'new-template': 'taskTemplates',
  };
  if (newTables[action]) {
    closeCreateMenu();
    const defaults = {};
    if (route === 'dashboard' && d.date) {
      if (action === 'new-task') defaults.due = d.date;
      if (['new-meeting', 'new-hearing'].includes(action)) defaults.eventDate = d.date;
    }
    if (d.matter) defaults.matterId = d.matter;
    else if (route === 'matters' && selected) defaults.matterId = selected;
    if (d.client) defaults.clientIds = [d.client];
    if (action === 'new-payment' && defaults.matterId) {
      const m = matter(defaults.matterId);
      if (m?.balance.remaining > 0) defaults.amount = m.balance.remaining;
    }
    if (['new-hearing', 'new-meeting'].includes(action) && ['hearings', 'meetings'].includes(route)) {
      if (d.date) defaults.eventDate = d.date;
      if (action === 'new-hearing' && !['all', 'team'].includes(calendarAdvocate))
        defaults.advocateId = calendarAdvocate;
      if (action === 'new-meeting' && calendarRoom !== 'all') defaults.room = calendarRoom;
    }
    openEditor(newTables[action], null, defaults);
    return;
  }
  if (action === 'remove') {
    if (!window.confirm('Перемістити запис до кошика? Його можна буде відновити.')) return;
    await command({
      type: 'remove',
      table: d.table,
      id: d.id,
      ...(d.table === 'enforcements' ? { version: modalConfig?.record?.version } : {}),
    });
    closeModal(true);
    if (selected === d.id) selected = null;
    render();
    toast('Запис переміщено до кошика.');
    return;
  }
  if (action === 'restore') {
    await command({ type: 'restore', id: d.id });
    render();
    toast('Запис відновлено.');
    return;
  }
  if (action === 'request-join') {
    await command({ type: 'requestJoin', id: d.id });
    render();
    toast('Запит передано команді цієї справи.');
    return;
  }
  if (action === 'confirm-join' || action === 'reject-join') {
    await command({
      type: action === 'confirm-join' ? 'confirmJoin' : 'rejectJoin',
      id: d.id,
      data: { userId: d.user },
    });
    render();
    toast(action === 'confirm-join' ? 'Участь у справі підтверджено.' : 'Запит відхилено.');
    return;
  }
  if (action === 'folder-options') {
    recordFolderOptions(d.table, d.id);
    return;
  }
  if (action === 'pick-folder') {
    const r = await api('pickFolder', { table: d.table, id: d.id, replaceId: d.folder });
    if (r) {
      closeModal(true);
      S = r.snapshot;
      render();
      toast('Папку прив’язано.');
    }
    return;
  }
  if (action === 'remove-folder') {
    await command({ type: 'removeFolder', table: d.table, id: d.id, data: { folderId: d.folder } });
    closeModal(true);
    render();
    toast('Папку відв’язано.');
    return;
  }
  if (action === 'pick-contract') {
    const path = await api('pickDocument');
    if (path) {
      document.getElementById('field-' + d.field).value = path;
      modalDirty = true;
    }
    return;
  }
  if (action === 'pick-document') {
    const path = await api('pickDocument');
    if (path) {
      $('#field-path').value = path;
      if (!$('#field-name').value) $('#field-name').value = path.split('/').at(-1);
      modalDirty = true;
    }
    return;
  }
  if (action === 'open-link') {
    await api('openLink', { table: d.table, id: d.id, folderId: d.folder });
    return;
  }
  if (action === 'event-detail') {
    eventDetail(d.table, d.id);
    return;
  }
  if (action === 'calendar-event') {
    const scroll = $('.time-scroll'),
      event = calendarRecords().find((e) => e.id === d.id);
    if (scroll && event) {
      const segment = daySegments([event], d.date)[0];
      const range = calendarDayRange(route === 'meetings'),
        target =
          ((Math.min(range.endMinute, Math.max(range.startMinute, segment?.startMinute || 0)) -
            range.startMinute) /
            60) *
          HOUR_HEIGHT;
      calendarScroll =
        target < scroll.scrollTop || target > scroll.scrollTop + scroll.clientHeight - 100
          ? Math.max(0, target - HOUR_HEIGHT)
          : scroll.scrollTop;
    }
    calendarEventId = d.id;
    calendarDay = d.date;
    calendarInspectorOpen = true;
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-focus-day' || action === 'calendar-overflow') {
    calendarDay = d.date;
    calendarEventId = null;
    calendarInspectorOpen = true;
    refreshWorkspace();
    $('#calendar-details .inspector-header h3')?.focus({ preventScroll: true });
    return;
  }
  if (action === 'calendar-day-list') {
    calendarEventId = null;
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-inspector-toggle') {
    calendarInspectorOpen = !calendarInspectorOpen;
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-mode') {
    calendarMode = d.mode;
    calendarEventId = null;
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-today') {
    calendarDay = today();
    calendarEventId = null;
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-select-day') {
    calendarDay = d.date;
    calendarMode = 'day';
    refreshWorkspace();
    return;
  }
  if (action === 'calendar-prev' || action === 'calendar-next') {
    const delta = action === 'calendar-next' ? 1 : -1;
    if (calendarMode === 'month') {
      const date = civilDate(calendarDay.slice(0, 8) + '01');
      date.setUTCMonth(date.getUTCMonth() + delta);
      calendarDay = date.toISOString().slice(0, 10);
    } else calendarDay = shiftDate(calendarDay, delta * (calendarMode === 'week' ? 7 : 1));
    calendarEventId = null;
    refreshWorkspace();
    $(`[data-action="${action}"]`)?.focus({ preventScroll: true });
    return;
  }
  if (action === 'new-calendar') {
    if (
      !['hearings', 'meetings'].includes(route) ||
      !moduleAllowed(route) ||
      S.actor.role === 'reception'
    )
      return;
    const defaults = { eventDate: d.date || calendarDay };
    if (route === 'meetings' && S.settings.rooms.includes(calendarRoom)) defaults.room = calendarRoom;
    if (
      route === 'hearings' &&
      S.users.some((user) => user.id === calendarAdvocate && user.active && user.role === 'leader')
    )
      defaults.advocateId = calendarAdvocate;
    openEditor(route, null, defaults);
    return;
  }
  if (notificationCenter.handle(action, d)) return;
  if (action === 'task-templates') {
    closeModal(true);
    await go('settings');
    settingsTab = 'templates';
    refreshWorkspace();
    return;
  }
  if (
    ['remove-completed-task', 'remove-selected-tasks', 'remove-all-completed-tasks'].includes(action)
  ) {
    // An individual task can also be deleted from its case, independently of
    // the last task-list scope. Bulk actions stay inside the visible result set.
    const individual = action === 'remove-completed-task';
    if (!individual && (route !== 'tasks' || selected || tab !== 'done')) return;
    const rows = individual
      ? S.tasks.filter((t) => t.id === d.id && t.status === 'Виконано' && t.canDelete)
      : completedRows().filter((t) => t.canDelete);
    const ids = rows
      .filter((t) => action !== 'remove-selected-tasks' || completedTaskSelection.has(t.id))
      .map((t) => t.id);
    if (!ids.length) return;
    showModal(
      'Видалити виконані завдання',
      `<p class="modal-label">Завдань: ${ids.length}. Їх буде переміщено в кошик; звідти можна відновити.</p>`,
      button('Скасувати', 'close-modal') + button('Видалити', 'confirm-remove-completed', '', 'danger'),
      'small',
    );
    modalConfig = { completedIds: ids };
    return;
  }
  if (action === 'confirm-remove-completed') {
    element.disabled = true;
    try {
      await command({ type: 'removeCompletedTasks', data: { ids: modalConfig.completedIds } });
      completedTaskSelection.clear();
      closeModal(true);
      render();
      toast('Виконані завдання переміщено в кошик.');
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'apply-template') {
    templateDialog({ matterId: d.matter, templateId: d.template });
    return;
  }
  if (action === 'report') {
    reportDialog(d.scope, d.id);
    return;
  }
  if (action === 'print-bill') {
    element.disabled = true;
    try {
      await api('printBill', d.id);
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'print-report' || action === 'report-generate') {
    const context = modalConfig?.reportContext,
      token = context?.preview;
    if (!token) return;
    element.disabled = true;
    try {
      await api(action === 'print-report' ? 'printReport' : 'generateReport', { token });
      if (
        action === 'report-generate' &&
        modalConfig?.reportContext === context &&
        context.preview === token
      ) {
        $('#report-saved').textContent = 'Звіт завантажено.';
        toast('Звіт завантажено.');
      }
    } catch (error) {
      if (modalConfig?.reportContext === context) {
        resetReportPreview(context);
        dialogError(error);
      }
    } finally {
      element.disabled = context.preview !== token;
    }
    return;
  }
  if (action === 'report-preview') {
    const context = modalConfig?.reportContext;
    if (!context) return;
    const revision = ++context.revision;
    resetReportPreview(context);
    element.disabled = true;
    try {
      const { token, html } = await api('previewReport', reportOptions(context));
      if (modalConfig?.reportContext !== context || context.revision !== revision) return;
      context.preview = token;
      modalConfig.blobURL = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      $('#report-preview').innerHTML =
        `<iframe class="bill-preview report-preview" title="Попередній перегляд звіту" sandbox="" src="${modalConfig.blobURL}"></iframe>`;
      $('[data-action="report-generate"]').disabled = false;
      $('[data-action="print-report"]').disabled = false;
    } catch (error) {
      if (modalConfig?.reportContext === context) dialogError(error);
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'bill-remove') {
    const b = S.bills.find((x) => x.id === d.id);
    if (!b?.canDelete) return;
    if (!closeModal()) return;
    const paired = S.bills.find((x) => x.id === b.pairedBillId),
      approved = b.status === 'Затверджено',
      pairByDefault = !approved && paired?.status === 'Чернетка';
    showModal(
      approved ? 'Видалити затверджений документ' : 'Видалити чернетку',
      `<p class="modal-label">${b.kind === 'act' ? 'Акт' : 'Рахунок'} ${esc(b.number || '· чернетка')} від ${dateLabel(b.date)} буде переміщено до кошика. Документ можна буде відновити.</p>${b.canDeletePair ? `<label class="check section-gap"><input id="delete-paired-bill" type="checkbox" ${pairByDefault ? 'checked' : ''}><span>Також видалити пов’язаний ${paired.kind === 'act' ? 'акт' : 'рахунок'}${paired.status === 'Затверджено' ? ' · ' + esc(paired.number) + ', затверджено' : ''}</span></label>` : ''}<p class="small muted section-gap">Нумерація, оплати та записи роботи залишаться без змін.</p>`,
      button('Скасувати', 'close-modal') +
        button(approved ? 'Далі' : 'Видалити', 'confirm-bill-remove', '', 'danger'),
      'small',
    );
    modalConfig = { deleteBill: { id: b.id, version: b.version, pairedVersion: paired?.version } };
    $('#delete-paired-bill')?.addEventListener('change', (event) => {
      $('[data-action=confirm-bill-remove]').textContent =
        approved || (event.target.checked && paired?.status === 'Затверджено') ? 'Далі' : 'Видалити';
    });
    return;
  }
  if (action === 'confirm-bill-remove' || action === 'confirm-approved-bill-remove') {
    const pending = modalConfig?.deleteBill;
    if (!pending) return;
    const paired =
      action === 'confirm-approved-bill-remove'
        ? pending.paired
        : $('#delete-paired-bill')?.checked === true;
    const b = S.bills.find((x) => x.id === pending.id),
      linked = paired && S.bills.find((x) => x.id === b?.pairedBillId),
      approved = b?.status === 'Затверджено' || linked?.status === 'Затверджено';
    if (action === 'confirm-bill-remove' && approved) {
      const docs = [b, linked].filter(Boolean);
      showModal(
        'Підтвердити видалення повторно',
        `<p class="modal-label">Ви видаляєте ${docs.length > 1 ? 'документи' : 'документ'}, серед яких є затверджений.</p><ul class="modal-label section-gap">${docs.map((doc) => `<li>${doc.kind === 'act' ? 'Акт' : 'Рахунок'} ${esc(doc.number || '· чернетка')} · ${money(doc.total, doc.currency)}</li>`).join('')}</ul><p class="modal-label section-gap">Підтверджуєте переміщення до кошика? За потреби затверджений документ відновиться з тим самим номером і незміненим змістом.</p>`,
        button('Скасувати', 'close-modal') +
          button('Так, перемістити до кошика', 'confirm-approved-bill-remove', 'disabled', 'danger'),
        'small',
      );
      modalConfig = { deleteBill: { ...pending, paired, approvedConfirmed: true } };
      const confirmation = modalConfig;
      $('.dialog-footer [data-action=close-modal]')?.focus();
      setTimeout(() => {
        if (modalConfig === confirmation)
          $('[data-action=confirm-approved-bill-remove]')?.removeAttribute('disabled');
      }, 500);
      return;
    }
    if (action === 'confirm-approved-bill-remove' && pending.approvedConfirmed !== true) return;
    element.disabled = true;
    try {
      await command({
        type: 'remove',
        table: 'bills',
        id: pending.id,
        version: pending.version,
        data: {
          paired,
          pairedVersion: pending.pairedVersion,
          confirmApproved: action === 'confirm-approved-bill-remove',
        },
      });
      closeModal(true);
      render();
      toast(paired ? 'Рахунок і акт переміщено до кошика.' : 'Документ переміщено до кошика.');
    } catch (error) {
      dialogError(error);
    } finally {
      element.disabled = false;
    }
    return;
  }
  if (action === 'bill-detail') {
    await billDetail(d.id);
    return;
  }
  if (action === 'approve-bill') {
    await command({ type: 'approveBill', id: d.id });
    closeModal(true);
    render();
    await billDetail(d.id);
    toast('Документ затверджено. Дані й оформлення зафіксовано.');
    return;
  }
  if (action === 'bill-version') {
    const b = S.bills.find((x) => x.id === d.id);
    closeModal(true);
    openEditor('bills', null, {
      ...b,
      id: undefined,
      previousId: b.id,
      status: 'Чернетка',
      number: '',
      frozen: undefined,
      pdfPath: undefined,
    });
    return;
  }
  if (action === 'add-line') {
    const container = $('#bill-services');
    container.insertAdjacentHTML('beforeend', serviceEditor({}, container.children.length));
    modalDirty = true;
    recalculateBill();
    return;
  }
  if (action === 'remove-line') {
    element.closest('.service-editor')?.remove();
    modalDirty = true;
    recalculateBill();
    return;
  }
  if (action === 'service-auto') {
    element.closest('.service-editor').dataset.fixed = 'false';
    modalDirty = true;
    recalculateBill();
    return;
  }
  if (action === 'bill-time') {
    const id = $('#field-matterId').value,
      kind = $('#field-kind').value;
    const used = new Set(
      S.bills
        .filter((b) => (kind === 'pair' || b.kind === kind) && b.status === 'Затверджено')
        .flatMap((b) => b.timeIds || []),
    );
    const records = S.timeEntries.filter((t) => t.matterId === id && !used.has(t.id));
    if (!records.length) {
      toast('Немає ще не включених записів роботи.');
      return;
    }
    $('#bill-services').innerHTML = records
      .map((t, i) => serviceEditor({ description: t.description }, i))
      .join('');
    modalConfig.timeIds = records.map((t) => t.id);
    modalDirty = true;
    recalculateBill();
    return;
  }
  if (action === 'import') {
    await importDialog();
    return;
  }
  if (action === 'import-preview' || action === 'import-confirm') {
    const c = modalConfig?.importContext;
    if (!c) return;
    const table = c.getTable(),
      mapping = c.getMapping();
    if (!mapping[table === 'clients' ? 'name' : 'title'] || (table === 'matters' && !mapping.clientName))
      throw new Error('Зіставте обов’язкові колонки.');
    if (action === 'import-confirm' && !c.getReport()) return;
    const r = await api('importRows', {
      table,
      rows: c.csv.rows,
      mapping,
      dryRun: action === 'import-preview',
    });
    if (action === 'import-preview') {
      c.setReport(r);
      $('#import-report').innerHTML =
        `<div class="import-results"><strong>Буде додано: ${r.results.length}. Пропущено: ${r.failures.length}.</strong>${r.failures
          .slice(0, 20)
          .map((x) => `<div class="error-row">Рядок ${x.row}: ${esc(x.message)}</div>`)
          .join('')}${r.results
          .slice(0, 8)
          .map((x) => `<div>✓ ${esc(x.name)}</div>`)
          .join('')}</div>`;
      $('[data-action="import-confirm"]').disabled = !r.results.length;
    } else {
      S = r.snapshot;
      closeModal(true);
      go(table);
      toast(`Імпортовано ${r.results.length}; пропущено ${r.failures.length}.`);
    }
    return;
  }
  if (action === 'merge-client') {
    showModal(
      'Об’єднати картки клієнта',
      `<p class="modal-label">Справи й документи дубля прив’язуються до основної картки. Реквізити затверджених документів залишаються незмінними.</p><div class="section-gap">${selectField(
        'merge-target',
        'Основна картка',
        S.clients.filter((x) => x.id !== d.id).map((x) => [x.id, x.name]),
        '',
        true,
      )}</div>`,
      `${button('Скасувати', 'close-modal')}${button('Об’єднати', 'merge-confirm', `data-source="${d.id}"`, 'primary')}`,
    );
    return;
  }
  if (action === 'merge-confirm') {
    if (!window.confirm('Підтверджуєте, що це дубль того самого клієнта?')) return;
    const target = $('#field-merge-target').value;
    await command({ type: 'mergeClients', data: { sourceId: d.source, targetId: target } });
    closeModal(true);
    go('clients', target);
    toast('Картки об’єднано.');
    return;
  }
}
document.addEventListener('click', async (event) => {
  if (!event.target.closest('.record-filter-anchor')) closeListFilters();
  if (!event.target.closest('.global-search')) $('#search-results')?.replaceChildren();
  const buttonElement = event.target.closest('[data-action]');
  if (!buttonElement) {
    if (!event.target.closest('.global-search')) $('#search-results')?.replaceChildren();
    if (!event.target.closest('.popup-menu')) {
      closeCreateMenu();
    }
    return;
  }
  if (buttonElement.disabled) return;
  if (buttonElement.closest('#search-results')) {
    $('#global-search').value = '';
    $('#search-results').replaceChildren();
  }
  try {
    await handleAction(buttonElement.dataset.action, buttonElement.dataset, buttonElement);
  } catch (e) {
    if ($('#dialog-error')) dialogError(e);
    else toast(e.message, true);
  }
});
document.addEventListener('keydown', (event) => {
  if (document.querySelector('.link-dialog[open]')) return;
  if (
    event.key === 'Escape' &&
    !event.defaultPrevented &&
    route === 'hearings' &&
    roseGlasses.active(S?.actor.id) &&
    !$('#overlay-root').children.length &&
    !modalConfig &&
    !menuOpen &&
    event.target.closest?.('.rose-head,.calendar-panel')
  ) {
    event.preventDefault();
    roseGlasses.toggle(S.actor.id, refreshWorkspace, true);
    return;
  }
  if (
    event.key === 'Escape' &&
    !event.defaultPrevented &&
    route === 'dashboard' &&
    !$('#overlay-root').children.length &&
    !modalConfig &&
    !menuOpen &&
    !event.target.closest?.('.topbar') &&
    dashboardUI.dismissPanel()
  ) {
    event.preventDefault();
    return;
  }
  if (event.key === 'Escape' && $('#record-filter-menu')) {
    event.preventDefault();
    closeListFilters(true);
    return;
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    $('#global-search')?.focus();
  }
  if ($('#error-popup')) {
    if (event.key === 'Escape') {
      event.preventDefault();
      dismissError();
    }
    if (event.key === 'Tab') {
      const items = [...$('#error-popup').querySelectorAll('button:not(:disabled),textarea,input')];
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items.at(-1)?.focus();
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault();
        items[0]?.focus();
      }
    }
    return;
  }
  if (event.key === 'Escape') {
    if ($('#overlay-root').children.length || modalConfig?.fullPage) closeModal();
    else {
      closeCreateMenu();
      $('#search-results')?.replaceChildren();
    }
  }
  if (event.key === 'Tab' && $('#overlay-root').children.length) {
    const items = [
      ...$('#overlay-root').querySelectorAll(
        'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),iframe',
      ),
    ];
    const first = items[0],
      last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
});
// The dashboard is refreshed once at each minute boundary. Keep the same
// event set in the lists, counters and planner when returning from sleep.
document.addEventListener('visibilitychange', () => {
  if (
    !document.hidden &&
    route === 'dashboard' &&
    S &&
    !modalConfig &&
    !dashboardUI.editing() &&
    !document.activeElement?.matches('#global-search')
  )
    refreshWorkspace();
});
async function boot() {
  try {
    S = (await api('boot')).snapshot;
    if (matchMedia('(max-width: 760px)').matches && !document.querySelector('.layout')) {
      mountSchedule(S);
      return;
    }
    observeDateInputs(document);
    route = S.permissions.modules[0] || 'settings';
    render();
  } catch (e) {
    $('#app').textContent = e.message;
  }
}
boot();
function personalLinksSettings() {
  return `<section class="panel"><div class="panel-title"><h3>Мої посилання</h3>${button(icon('plus') + 'Додати посилання', 'new-personal-link', '', 'primary')}</div><div class="panel-body"><p class="small muted">Кнопки на «Мій день». Назва — до 20 символів. Посилання доступні лише у вашому профілі.</p></div>${(S.personalLinks || []).map((l) => `<div class="folder-row personal-link-row">${icon('external')}<div class="folder-info"><strong>${esc(l.label)}</strong><div class="folder-path" title="${esc(l.url)}">${esc(l.url)}</div></div>${ib('edit', 'edit-personal-link', `data-id="${l.id}"`, 'Редагувати посилання')}${ib('trash', 'remove-personal-link', `data-id="${l.id}"`, 'Прибрати посилання')}</div>`).join('')}</section>`;
}
function personalLinkDialog(id) {
  const link = (S.personalLinks || []).find((l) => l.id === id) || {};
  showModal(
    id ? 'Редагувати посилання' : 'Додати посилання',
    `<form id="personal-link-form"><div class="form-grid">${inputField('label', 'Назва кнопки', link.label, 'text', true, 'До 20 символів', 'required maxlength="20"')}${inputField('url', 'Посилання', link.url, 'url', true, '', 'required maxlength="2048" placeholder="https://"')}</div></form>`,
    button('Скасувати', 'close-modal') +
      '<button class="btn primary" type="submit" form="personal-link-form">Зберегти</button>',
    'small',
  );
  $('#personal-link-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const submit = $('[form=personal-link-form]');
    submit.disabled = true;
    try {
      S = await api('savePersonalLink', {
        ...Object.fromEntries(new FormData(e.target)),
        ...(id ? { id } : {}),
      });
      closeModal(true);
      render();
      toast('Посилання збережено.');
    } catch (err) {
      dialogError(err);
    } finally {
      submit.disabled = false;
    }
  });
}
function completedRows() {
  return taskListRows('done');
}
function completedTaskTools(rows) {
  const deletable = rows.filter((t) => t.canDelete),
    selected = deletable.filter((t) => completedTaskSelection.has(t.id));
  return `<div class="completed-task-tools"><span class="small muted">Вибрано: <b id="completed-selection-count">${selected.length}</b></span><div class="actions">${button(icon('trash') + 'Видалити вибрані', 'remove-selected-tasks', selected.length ? '' : 'disabled')}${button(icon('trash') + (query ? 'Видалити всі знайдені' : 'Видалити всі виконані'), 'remove-all-completed-tasks', deletable.length ? '' : 'disabled')}</div></div>`;
}
function wireCompletedTaskSelection() {
  const boxes = [...document.querySelectorAll('[data-completed-task]:not(:disabled)')],
    all = $('#select-completed-page');
  if (!all) return;
  const update = () => {
    const valid = new Set(
      completedRows()
        .filter((t) => t.canDelete)
        .map((t) => t.id),
    );
    for (const id of completedTaskSelection) if (!valid.has(id)) completedTaskSelection.delete(id);
    all.disabled = !boxes.length;
    all.checked = !!boxes.length && boxes.every((b) => b.checked);
    all.indeterminate = boxes.some((b) => b.checked) && !all.checked;
    $('#completed-selection-count').textContent = completedTaskSelection.size;
    $('[data-action=remove-selected-tasks]').disabled = !completedTaskSelection.size;
  };
  for (const b of boxes)
    b.addEventListener('change', () => {
      if (b.checked) completedTaskSelection.add(b.dataset.completedTask);
      else completedTaskSelection.delete(b.dataset.completedTask);
      update();
    });
  all.addEventListener('change', () => {
    for (const b of boxes) {
      b.checked = all.checked;
      if (b.checked) completedTaskSelection.add(b.dataset.completedTask);
      else completedTaskSelection.delete(b.dataset.completedTask);
    }
    update();
  });
  update();
}
function hearingSoon(e) {
  const delta = new Date(e.start).getTime() - Date.now();
  return delta >= 0 && delta <= 3600000;
}
