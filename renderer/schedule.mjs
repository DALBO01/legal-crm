import {
  personalSchedule,
  dateKey,
  clock,
  kyivTimestamp,
  shiftDate,
} from '../src/personal-schedule.mjs';
import { request, signOut } from './client.mjs';

const escapeText = (x) =>
  String(x ?? '').replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
  );
const options = (rows, chosen) =>
  rows
    .map(
      (r) =>
        `<option value="${escapeText(r.id)}" ${r.id === chosen ? 'selected' : ''}>${escapeText(r.title || r.name)}</option>`,
    )
    .join('');
const button = (id, title, active = false) =>
  `<button type="button" data-schedule="${id}" ${active ? 'aria-pressed="true"' : ''}>${title}</button>`;
export function mountSchedule(initial) {
  const root = document.querySelector('#app');
  document.body.classList.add('mobile-schedule');
  let state = initial,
    day = dateKey(),
    tab = 'all',
    editing = '',
    busy = false;
  const modules = state.permissions.modules;
  const canCreate = state.actor.role !== 'reception';
  const matters = () => state.matters.filter((m) => m.canWrite);
  const leaders = state.users.filter((u) => u.active && u.role === 'leader');
  const tabs = [
    ['all', 'Усе'],
    ['hearings', 'Засідання'],
    ['meetings', 'Зустрічі'],
    ['tasks', 'Завдання'],
  ].filter(([id]) => id === 'all' || modules.includes(id));
  function editor() {
    const hearing = editing === 'hearings';
    return `<form id="schedule-form"><h2>${hearing ? 'Нове засідання' : 'Нова зустріч'}</h2>
  <label>Дата<input name="date" type="date" required value="${day}"></label>
  <label>Початок за Києвом<input name="time" type="time" required value="10:00"></label>
  <label>Тривалість у хвилинах<input name="minutes" type="number" min="${hearing ? 30 : 15}" max="720" required value="${hearing ? 30 : 15}"></label>
  ${
    hearing
      ? `<label>Справа<select name="matterId" required>${options(matters())}</select></label>
  <label>Адвокат<select name="advocateId" required>${options(leaders, state.actor.id)}</select></label>
  <label>Суд<input name="court" required></label>`
      : `<label>Назва зустрічі<input name="title" required></label>
  <label>Кімната<select name="room">${options(state.settings.rooms.map((name) => ({ name, id: name })))}</select></label>
  <label>Учасники<input name="externalParticipants"></label>`
  }
  <div class="schedule-actions">${button('cancel', 'Скасувати')}<button class="save">Зберегти</button></div></form>`;
  }
  function item(row) {
    const matter = state.matters.find((x) => x.id === row.matterId);
    const heading = row.type === 'hearing' ? row.court : row.title;
    const info = [row.room, row.courtNumber || matter?.courtNumber, matter?.title, row.participants]
      .filter(Boolean)
      .join(' · ');
    return `<article><time>${row.type === 'task' ? escapeText(row.due + ' ' + (row.dueTime || '')) : clock(row.start) + (row.end ? ' – ' + clock(row.end) : '')}</time><h2>${escapeText(heading || 'Подія')}</h2><p>${escapeText(info)}</p></article>`;
  }
  function calendar() {
    const schedule = personalSchedule(state, day, { allTasks: tab === 'tasks' });
    const rows = tab === 'all' ? [...schedule.events, ...schedule.tasks] : schedule[tab];
    return `<div class="date-nav">${button('prev', 'Назад')}<input aria-label="Дата" id="schedule-date" type="date" value="${day}">${button('next', 'Далі')}</div>
  <div class="schedule-actions">${button('today', 'Сьогодні')}${button('refresh', 'Оновити')}</div>
  <nav>${tabs.map(([key, title]) => button(key, title, key === tab)).join('')}</nav>
  ${tab === 'tasks' ? '<p>Усі мої невиконані завдання</p>' : ''}
  <section>${rows.length ? rows.map(item).join('') : '<p>Немає записів для цього перегляду.</p>'}</section>
  <div class="schedule-actions">${canCreate && modules.includes('hearings') && matters().length && leaders.length ? button('add-hearing', '+ Засідання') : ''}
  ${canCreate && modules.includes('meetings') ? button('add-meeting', '+ Зустріч') : ''}</div>`;
  }
  function render() {
    root.innerHTML = `<main class="schedule"><header><h1>Мій розклад</h1>${state.localDemo ? '' : button('exit', 'Вийти')}</header>
  <p>${escapeText(state.storageLabel)}</p>${editing ? editor() : calendar()}<p role="alert"></p></main>`;
  }
  async function run(action) {
    if (busy) return;
    busy = true;
    root.inert = true;
    try {
      await action();
      render();
    } catch (e) {
      root.querySelector('[role=alert]').textContent = e.message;
    } finally {
      busy = false;
      root.inert = false;
    }
  }
  root.addEventListener('change', (e) => {
    if (e.target.id === 'schedule-date' && e.target.value) {
      day = e.target.value;
      render();
    }
  });
  root.addEventListener('click', (e) => {
    const key = e.target.closest('[data-schedule]')?.dataset.schedule;
    if (!key) return;
    if (key === 'exit') return signOut();
    void run(async () => {
      if (key === 'refresh') state = (await request('boot', null, state)).snapshot;
      else if (key === 'today') day = dateKey();
      else if (key === 'next' || key === 'prev') day = shiftDate(day, key === 'next' ? 1 : -1);
      else if (key === 'add-hearing') editing = 'hearings';
      else if (key === 'add-meeting') editing = 'meetings';
      else if (key === 'cancel') editing = '';
      else if (tabs.some(([id]) => id === key)) tab = key;
    });
  });
  root.addEventListener('submit', (e) => {
    if (e.target.id !== 'schedule-form') return;
    e.preventDefault();
    const { date, time, minutes, ...fields } = Object.fromEntries(new FormData(e.target));
    void run(async () => {
      const start = kyivTimestamp(date, time);
      const data = {
        ...fields,
        start,
        end: new Date(Date.parse(start) + Number(minutes) * 60000).toISOString(),
      };
      state = (await request('command', { type: 'save', table: editing, data }, state)).snapshot;
      day = date;
      tab = 'all';
      editing = '';
    });
  });
  render();
}
