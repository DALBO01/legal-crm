import { canModule, userForSession } from './access.mjs';

// A choice belongs to the signed-in profile in this local workspace. Calendar
// positions, notifications and the temporary glasses effect never enter it.
function allowed(state, actor, section, value) {
  if (typeof value !== 'string' || !value || !canModule(actor, section)) return false;
  if (value === 'all') return true;
  if (section === 'meetings') return state.settings.rooms.includes(value);
  return value === 'team'
    ? actor.role !== 'reception'
    : state.users.some((u) => u.role === 'leader' && u.id === value && u.active);
}
export function calendarPreferences(state, actorId) {
  const actor = userForSession(state, actorId);
  if (!actor) return {};
  const choices = state.calendarPreferences || {},
    saved = Object.hasOwn(choices, actorId) ? choices[actorId] : null;
  const out = {};
  for (const section of ['hearings', 'meetings']) {
    if (!canModule(actor, section)) continue;
    const fallback =
      section === 'meetings' || actor.role === 'reception'
        ? 'all'
        : actor.role === 'leader'
          ? actor.id
          : 'team';
    out[section] = allowed(state, actor, section, saved?.[section]) ? saved[section] : fallback;
  }
  return out;
}
export function withCalendarPreference(state, actorId, { section, value } = {}) {
  const actor = userForSession(state, actorId);
  if (!actor || !['hearings', 'meetings'].includes(section) || !allowed(state, actor, section, value))
    throw new Error('Виберіть доступний фільтр календаря.');
  const choices = state.calendarPreferences || {},
    previous = Object.hasOwn(choices, actorId) ? choices[actorId] : null;
  if (previous?.[section] === value) return state;
  return { ...state, calendarPreferences: { ...choices, [actorId]: { ...previous, [section]: value } } };
}
