// A local display preference only. Never widen the CRM permission snapshot or
// remove occupied times from the calendar used to suggest a meeting.
import { courtNumberKey } from './court-match.mjs';
import { calendarEventInstant } from './kyiv-calendar.mjs';

export const DAY_RULES = [
  ['team', 'За моєї участі'],
  ['all', 'Усі доступні'],
  ['customs', 'Лише митні'],
  ['none', 'Не показувати'],
];
const modes = new Set(DAY_RULES.map(([id]) => id));
const validId = (id) =>
  typeof id === 'string' && id.length > 0 && id.length <= 160 && !/[\u0000-\u001f]/u.test(id);
const numberKey = (value) => {
  const key = courtNumberKey(value);
  return key && key.length <= 150 && /^[\p{L}\p{N}./()_-]+$/u.test(key) ? 'number:' + key : '';
};
const caseKey = (id) => 'case:' + id;
const validKey = (key) =>
  typeof key === 'string' &&
  ((key.startsWith('case:') && validId(key.slice(5))) ||
    (key.startsWith('number:') && numberKey(key.slice(7)) === key));

export function initialDayScope() {
  return { other: 'team', personal: true, exceptions: [], rules: [] };
}
export function normalizeDayScope(value) {
  const rules = new Map(),
    exceptions = new Map();
  if (Array.isArray(value?.rules))
    for (const r of value.rules.slice(0, 256)) {
      if (validId(r?.id) && modes.has(r.mode)) rules.set(r.id, { id: r.id, mode: r.mode });
    }
  if (Array.isArray(value?.exceptions))
    for (const entry of value.exceptions.slice(0, 5000)) {
      if (validKey(entry?.key) && typeof entry.show === 'boolean')
        exceptions.set(entry.key, { key: entry.key, show: entry.show });
    }
  return {
    other: modes.has(value?.other) ? value.other : 'team',
    personal: value?.personal !== false,
    rules: [...rules.values()],
    exceptions: [...exceptions.values()],
  };
}

export function hasDayFilter(scope) {
  return (
    scope.other !== 'team' ||
    !scope.personal ||
    scope.exceptions.length > 0 ||
    scope.rules.some((r) => r.mode !== 'team')
  );
}

export function isCustomsMatter(matter) {
  // Do not scan personal notes, financial fields, clients or other free text.
  const label = [matter?.area, matter?.title]
    .filter(Boolean)
    .join(' ')
    .normalize('NFKC')
    .replace(/державн\p{L}*\s+мит(?:о|а|ом)(?!\p{L})/giu, ' ');
  return /(?:^|[^\p{L}\p{N}])(?:(?:роз|за|пере)?митн\p{L}*|держмитслужб\p{L}*|митниц\p{L}*|мито|мита|митом|мку|мк\s+україни|пмп)(?![\p{L}\p{N}])/iu.test(
    label,
  );
}

export function dayAdvocates(view) {
  return (view.users || []).filter((u) => u.role === 'leader' && u.active !== false);
}

// Older cards can have a hearing lawyer but no leader in the team.
// Only use that fallback when the card has no active leader of its own.
function advocatesForMatters(view, leaders) {
  const fallback = new Map();
  if (view.permissions?.modules?.includes('hearings'))
    for (const h of view.hearings || []) {
      if (!h.matterId || h.restricted || !leaders.has(h.advocateId)) continue;
      if (!fallback.has(h.matterId)) fallback.set(h.matterId, new Set());
      fallback.get(h.matterId).add(h.advocateId);
    }
  return (m) => {
    const ids = (m.memberIds || []).filter((id) => leaders.has(id));
    return ids.length ? ids : Array.from(fallback.get(m.id) || []);
  };
}

export function daySelection(view, raw = view.dashboardLayout?.scope) {
  const scope = raw ? normalizeDayScope(raw) : initialDayScope(view);
  const actor = view.actor.id,
    leaders = new Set(dayAdvocates(view).map((u) => u.id));
  const advocates = advocatesForMatters(view, leaders);
  const rules = new Map(scope.rules.map((r) => [r.id, r.mode]));
  const exceptions = new Map(scope.exceptions.map((e) => [e.key, e.show]));
  const matters = new Map((view.matters || []).map((m) => [m.id, m]));
  const visible = new Set(),
    byNumber = new Map();
  const rule = (id) => rules.get(id) || 'team';
  const participating = (m) =>
    !!m && (m.memberIds?.includes(actor) || m.responsibleId === actor || view.actor.role === 'trainee');
  const accepts = (mode, m) =>
    mode === 'all' ||
    (mode === 'team' && participating(m)) ||
    (mode === 'customs' && !!m && isCustomsMatter(m));
  for (const m of matters.values()) {
    const key = numberKey(m.courtNumber);
    if (key) byNumber.set(key, byNumber.has(key) ? null : m);
  }
  // An unlinked hearing with the same number can belong to a different
  // lawyer. Keep its choice separate until the calendar actually links it.
  if (exceptions.size)
    for (const h of view.hearings || []) {
      if (h.automatic && !h.restricted && !h.matterId && h.courtNumber)
        byNumber.set(numberKey(h.courtNumber), null);
    }
  const opinion = (m, num) => {
    if (m && exceptions.has(caseKey(m.id))) return exceptions.get(caseKey(m.id));
    // A number pinned before the card existed survives a later unique link.
    if (!m || byNumber.get(num) === m) return exceptions.get(num);
  };
  for (const m of matters.values()) {
    const adv = advocates(m);
    const include =
      opinion(m, numberKey(m.courtNumber)) ??
      (adv.length ? adv.some((id) => accepts(rule(id), m)) : accepts(scope.other, m));
    if (include) visible.add(m.id);
  }
  const showHearing = (h) => {
    if (scope.personal && h.advocateId === actor) return true;
    if (h.restricted) return false;
    const m = matters.get(h.matterId);
    if (h.matterId && !m) return false;
    const num = numberKey(m?.courtNumber || h.courtNumber);
    const decision = opinion(m, num);
    if (decision !== undefined) return decision;
    if (m && !visible.has(m.id)) return false;
    if (leaders.has(h.advocateId)) return accepts(rule(h.advocateId), m);
    if (m) return true;
    // No attribution means no customs match. Explicit selection is still possible.
    return !!h.automatic && accepts(scope.other, null);
  };
  const ownMeeting = (e) => e.creatorId === actor || e.participantIds?.includes(actor);
  const showMeeting = (e) =>
    !!(
      (scope.personal && ownMeeting(e)) ||
      (!e.restricted &&
        (e.matterId
          ? visible.has(e.matterId)
          : ownMeeting(e) || scope.other === 'team' || scope.other === 'all'))
    );
  const showTask = (t) =>
    !t.matterId || visible.has(t.matterId) || (scope.personal && t.assigneeId === actor);
  const showNote = (n) => !n.matterId || visible.has(n.matterId);
  return { scope, visible, rule, showHearing, showMeeting, showTask, showNote };
}

// Only list cases from this user's authorized snapshot. Upcoming DSA numbers
// can be selected even before the team has created the corresponding card.
export function dayCandidates(view, now = Date.now()) {
  const names = new Map(dayAdvocates(view).map((u) => [u.id, u.name]));
  const advocates = advocatesForMatters(view, names);
  const chosen = new Set((view.dashboardLayout?.scope?.exceptions || []).map((e) => e.key));
  const result = [],
    byNumber = new Map();
  const prep = (row) =>
    result.push({
      ...row,
      search: [row.number, row.title, row.detail].join(' ').toLocaleLowerCase('uk'),
    });
  if (view.permissions.modules.includes('matters')) {
    for (const m of view.matters || []) {
      const detail = [
        ...advocates(m).map((id) => names.get(id)),
        m.area,
        isCustomsMatter(m) ? 'Митна справа' : '',
        m.status === 'Закрита' ? 'Закрита' : '',
      ]
        .filter(Boolean)
        .join(' · ');
      prep({
        key: caseKey(m.id),
        title: m.title,
        number: [m.number, m.courtNumber].filter(Boolean).join(' · № '),
        detail,
        closed: m.status === 'Закрита',
      });
    }
  }
  if (view.permissions.modules.includes('hearings'))
    for (const h of view.hearings || []) {
      if (!h.automatic || h.restricted || h.matterId || !h.courtNumber) continue;
      const key = numberKey(h.courtNumber),
        end = calendarEventInstant(h.end || h.start);
      if (!key || !Number.isFinite(end) || (end <= now && !chosen.has(key))) continue;
      const old = byNumber.get(key);
      if (!old || (old.end <= now && end > old.end) || (end > now && old.end > end))
        byNumber.set(key, { h, end });
    }
  for (const [key, { h }] of byNumber) {
    prep({
      key,
      hearing: h,
      number: '№ ' + h.courtNumber,
      title: h.court || 'Засідання ДСА',
      detail: ['ДСА', names.get(h.advocateId), 'Без прив’язки до справи'].filter(Boolean).join(' · '),
    });
  }
  return result.sort(
    (a, b) =>
      Number(!!a.closed) - Number(!!b.closed) ||
      a.number.localeCompare(b.number, 'uk', { numeric: true }),
  );
}

// An old local preference may survive a change of permissions. Never pass
// stale private case identifiers or former event numbers to another view.
export function scopedDayLayout(layout, view) {
  if (!layout.scope?.exceptions?.length) return layout;
  const permitted = new Set(),
    cards = new Map(),
    exceptions = [];
  if (view.permissions.modules.includes('matters'))
    for (const m of view.matters || []) {
      const id = caseKey(m.id),
        key = numberKey(m.courtNumber);
      permitted.add(id);
      if (key) cards.set(key, cards.has(key) ? null : id);
    }
  if (view.permissions.modules.includes('hearings'))
    for (const h of view.hearings || []) {
      if (h.automatic && !h.restricted && !h.matterId && h.courtNumber)
        permitted.add(numberKey(h.courtNumber));
    }
  // Keep a pinned number editable after linking, never guess between cards.
  const keys = new Set(layout.scope.exceptions.map((e) => e.key));
  for (const entry of layout.scope.exceptions) {
    if (permitted.has(entry.key)) exceptions.push(entry);
    else {
      const key = cards.get(entry.key);
      if (key && !keys.has(key)) exceptions.push({ key, show: entry.show });
    }
  }
  return { ...layout, scope: { ...layout.scope, exceptions } };
}
