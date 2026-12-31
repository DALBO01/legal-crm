import {
  currentNotifications,
  notificationSummary,
  notificationActorKey,
  pruneDismissals,
} from '../src/notifications.mjs';
import { ZONE, calendarEventInstant } from '../src/kyiv-calendar.mjs';
export function createNotificationCenter({
  getState,
  esc,
  icon,
  onOpen = () => {},
  storage = globalThis.localStorage,
  now = () => Date.now(),
}) {
  let open = false,
    owner = '',
    dismissed = {},
    lastSaved = '',
    lastSignal = '',
    timer,
    criticalSeen = {},
    criticalTimer,
    criticalKey = '';
  const current = () => {
    const state = getState();
    if (!state?.actor) return [];
    const key = notificationActorKey(state.actor.id);
    if (owner !== key) {
      owner = key;
      open = false;
      try {
        dismissed = JSON.parse(storage.getItem(key) || '{}');
      } catch {
        dismissed = {};
      }
      lastSaved = '';
      lastSignal = '';
      try {
        criticalSeen = JSON.parse(storage.getItem(key + ':critical') || '{}');
      } catch {
        criticalSeen = {};
      }
      criticalKey = '';
      document.getElementById('critical-notice')?.remove();
    }
    const items = currentNotifications(state, now());
    dismissed = pruneDismissals(dismissed, items, now());
    const serialized = JSON.stringify(dismissed);
    if (serialized !== lastSaved) {
      try {
        storage.setItem(owner, serialized);
      } catch {}
      lastSaved = serialized;
    }
    return items.filter((item) => !dismissed[item.key]);
  };
  const date = (item) =>
    item.table === 'tasks'
      ? new Date(item.at + 'T12:00:00Z').toLocaleDateString('uk-UA', {
          timeZone: 'UTC',
          day: 'numeric',
          month: 'short',
        })
      : new Date(calendarEventInstant(item.at)).toLocaleString('uk-UA', {
          timeZone: ZONE,
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  function panel(items) {
    return `<div id="notification-popover" class="notification-popover" role="region" aria-label="Сповіщення" ${open ? '' : 'hidden'}><div class="notification-popover-head"><h2>Сповіщення</h2>${items.length ? `<button type="button" data-action="notification-clear" class="notification-clear">Очистити</button>` : ''}</div><div class="notification-popover-body">${
      items.length
        ? `<ul>${items
            .slice(0, 100)
            .map(
              (item) =>
                `<li class="notification-item urgency-${item.level}" data-notification-key="${item.key}"><span class="notification-kind-icon" aria-hidden="true">${icon(item.table === 'tasks' ? 'tasks' : item.table === 'hearings' ? 'calendar' : 'office')}</span><button type="button" class="notification-content" data-action="notification-open" data-key="${item.key}"><span class="notification-kind">${esc(item.kind)}<span>${esc(item.label)}</span></span><strong>${esc(item.title)}</strong><span class="notification-detail">${esc(item.detail)}</span><time>${esc(date(item))}</time></button><button type="button" class="notification-dismiss" data-action="notification-dismiss" data-key="${item.key}" title="Прибрати сповіщення" aria-label="Прибрати сповіщення">${icon('close')}</button></li>`,
            )
            .join(
              '',
            )}</ul>${items.length > 100 ? '<p class="notification-more">Показано 100 найближчих сповіщень</p>' : ''}`
        : `<div class="notifications-empty">${icon('check')}<strong>Актуальних сповіщень немає</strong><span>Засідання, зустрічі й строки з’являться тут, коли наближатимуться.</span></div>`
    }</div></div>`;
  }
  function markup() {
    const items = current(),
      summary = notificationSummary(items);
    return `<div class="notification-center"><button id="notification-bell" type="button" data-action="notifications" class="icon-btn notification-bell urgency-${summary.level}" aria-label="Сповіщення${summary.count ? ' · ' + summary.count : ''}" title="Сповіщення" aria-expanded="${open}" aria-controls="notification-popover">${icon('bell')}${summary.count ? `<span class="notification-count" aria-hidden="true">${summary.count > 99 ? '99+' : summary.count}</span>` : ''}</button>${panel(items)}</div>`;
  }
  function update({ animate = false, focusKey = null } = {}) {
    const host = document.querySelector('.notification-center');
    if (!host) return;
    const items = current(),
      signal = items.map((i) => i.key).join('|'),
      previous = lastSignal;
    lastSignal = signal;
    const summary = notificationSummary(items),
      wasOpen = !document.getElementById('notification-popover')?.hidden;
    host.innerHTML = markup();
    const bell = document.getElementById('notification-bell'),
      popover = document.getElementById('notification-popover');
    if (animate && open && !wasOpen) popover?.classList.add('is-entering');
    if (signal !== previous && summary.count) bell?.classList.add('has-new');
    critical(items);
    if (focusKey)
      document
        .querySelector(`[data-action="notification-dismiss"][data-key="${CSS.escape(focusKey)}"]`)
        ?.focus({ preventScroll: true });
  }
  function close(restore = false) {
    if (!open) return;
    open = false;
    const popover = document.getElementById('notification-popover'),
      bell = document.getElementById('notification-bell');
    bell?.setAttribute('aria-expanded', 'false');
    if (popover) {
      popover.classList.remove('is-entering');
      popover.classList.add('is-leaving');
      const hide = () => {
        if (!open && popover.isConnected) {
          popover.hidden = true;
          popover.classList.remove('is-leaving');
        }
      };
      popover.addEventListener('animationend', hide, { once: true });
      setTimeout(hide, 180);
    }
    if (restore) bell?.focus({ preventScroll: true });
  }
  function hideCritical() {
    clearTimeout(criticalTimer);
    const host = document.getElementById('critical-notice');
    if (!host) return;
    host.classList.add('is-leaving');
    setTimeout(() => host.remove(), 180);
    criticalKey = '';
  }
  function critical(items) {
    const active = items.filter((item) => item.level >= 3);
    criticalSeen = pruneDismissals(criticalSeen, items, now());
    const shown = document.getElementById('critical-notice');
    if (shown && !active.some((item) => item.key === criticalKey)) hideCritical();
    const fresh = active.filter((item) => !criticalSeen[item.key]);
    if (!fresh.length || shown || document.hidden) return;
    const item = fresh[0],
      host = document.createElement('div');
    host.id = 'critical-notice';
    host.className = 'critical-notice';
    host.setAttribute('role', 'status');
    host.innerHTML =
      icon('bell') +
      `<button type="button" class="critical-notice-content" data-action="notification-critical-open" data-key="${item.key}"><strong>${esc(item.kind)} · ${esc(item.label)}</strong><span>${esc(item.title)}${fresh.length > 1 ? ' · ще ' + (fresh.length - 1) : ''}</span></button><button type="button" class="critical-notice-close" data-action="notification-critical-close" aria-label="Прибрати смужку сповіщення">${icon('close')}</button>`;
    document.querySelector('.main')?.append(host);
    criticalKey = item.key;
    for (const row of fresh) criticalSeen[row.key] = row.expiresAt;
    try {
      storage.setItem(owner + ':critical', JSON.stringify(criticalSeen));
    } catch {}
    clearTimeout(criticalTimer);
    criticalTimer = setTimeout(hideCritical, 5500);
  }
  function wire() {
    clearInterval(timer);
    update();
    timer = setInterval(() => {
      if (getState()) update();
    }, 60000);
  }
  function show() {
    current();
    open = true;
    update({ animate: true });
  }
  function handle(action, data) {
    if (action === 'notifications') {
      if (open) close(true);
      else show();
      return true;
    }
    if (!action.startsWith('notification-')) return false;
    const items = current();
    if (action === 'notification-critical-close') {
      hideCritical();
      return true;
    }
    if (action === 'notification-critical-open') {
      const item = items.find((i) => i.key === data.key);
      hideCritical();
      if (item) void onOpen(item);
      return true;
    }
    if (action === 'notification-dismiss') {
      const index = items.findIndex((i) => i.key === data.key),
        item = items[index];
      if (item) dismissed[item.key] = item.expiresAt;
      update({ focusKey: items[index + 1]?.key || items[index - 1]?.key });
      return true;
    }
    if (action === 'notification-clear') {
      for (const item of items) dismissed[item.key] = item.expiresAt;
      update();
      document.querySelector('.notifications-empty')?.setAttribute('tabindex', '-1');
      document.querySelector('.notifications-empty')?.focus({ preventScroll: true });
      return true;
    }
    if (action === 'notification-open') {
      const item = items.find((i) => i.key === data.key);
      close();
      if (item) void onOpen(item);
      return true;
    }
    return true;
  }
  document.addEventListener('click', (event) => {
    if (open && !event.target.closest('.notification-center')) close();
  });
  document.addEventListener(
    'keydown',
    (event) => {
      if (!open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        close(true);
        return;
      }
      if (event.key === 'ArrowDown' && event.target.id === 'notification-bell') {
        event.preventDefault();
        document.querySelector('.notification-content')?.focus();
      }
    },
    true,
  );
  document.addEventListener('focusin', (event) => {
    if (open && !event.target.closest('.notification-center')) close();
  });
  return {
    markup,
    wire,
    handle,
    update,
    show,
    close,
    reset() {
      clearInterval(timer);
      clearTimeout(criticalTimer);
      criticalSeen = {};
      criticalKey = '';
      document.getElementById('critical-notice')?.remove();
      open = false;
      owner = '';
      dismissed = {};
      lastSaved = '';
      lastSignal = '';
      document.getElementById('notification-popover')?.remove();
    },
  };
}
