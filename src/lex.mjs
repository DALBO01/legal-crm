export const LEX_NAME = 'LEXсики';
export const LEX_DAILY_LIMIT = 10;
export const LEX_THEME_PRICE = 20;
export const LEX_START_CREDIT = 10;
export const LEX_THEMES = [
  {
    id: 'blue',
    name: 'Класичний синій',
    description: 'Знайомий акцент вашого робочого простору.',
    accent: '#0b5caf',
    hover: '#084d94',
    soft: '#eef4fb',
    nav: '#142c46',
    satin: '#1b3653',
    focus: '#9bbfe1',
  },
  {
    id: 'pine',
    name: 'Тиха хвоя',
    description: 'Приглушений зелений із прохолодним характером.',
    accent: '#386d62',
    hover: '#2d584f',
    soft: '#eef5f2',
    nav: '#203832',
    satin: '#2a4942',
    focus: '#b1d1c6',
  },
  {
    id: 'slate',
    name: 'Північний сланець',
    description: 'Стриманий сіро-блакитний для ясного фокусу.',
    accent: '#536881',
    hover: '#43546b',
    soft: '#eff3f7',
    nav: '#273340',
    satin: '#354556',
    focus: '#bdccdc',
  },
  {
    id: 'plum',
    name: 'Матовий аметист',
    description: 'М’який сливовий акцент, спокійний і виразний.',
    accent: '#70516d',
    hover: '#5c425a',
    soft: '#f5eff5',
    nav: '#342b37',
    satin: '#46384a',
    focus: '#d4bcd3',
  },
  {
    id: 'burgundy',
    name: 'Глибоке бургунді',
    description: 'Приглушений винний відтінок із теплим характером.',
    accent: '#7f4053',
    hover: '#693444',
    soft: '#f7eff2',
    nav: '#3b2932',
    satin: '#4d343f',
    focus: '#dbb7c2',
  },
  {
    id: 'rose',
    name: 'Спокійний рожевий',
    description: 'Пудровий акцент із м’яким стриманим звучанням.',
    accent: '#956177',
    hover: '#7b5062',
    soft: '#f7eff3',
    nav: '#3c2d36',
    satin: '#503d48',
    focus: '#ddc1cd',
  },
  {
    id: 'earth',
    name: 'Теплий кашемір',
    description: 'Природний коричневий із теплим світлим тлом.',
    accent: '#80634a',
    hover: '#69513d',
    soft: '#f6f1eb',
    nav: '#393027',
    satin: '#4b4033',
    focus: '#d8c7b4',
  },
];
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Kyiv',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const day = (at) => dayFormat.format(new Date(at));
const own = (s, id) => (Object.hasOwn(s.lex?.users || {}, id) ? s.lex.users[id] : null);
const balance = (wallet) => (wallet?.entries || []).reduce((n, e) => n + e.amount, 0);
const wallet = (s, id) => {
  s.lex ??= { version: 1, users: {} };
  if (!own(s, id))
    Object.defineProperty(s.lex.users, id, {
      value: { revision: 0, theme: 'blue', entries: [], claims: {} },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  return own(s, id);
};
const entry = (w, amount, kind, at, extra = {}) => {
  w.entries.push({ id: crypto.randomUUID(), rule: 1, amount, kind, at, day: day(at), ...extra });
  w.revision++;
};
const earned = (w, date) =>
  (w?.entries || [])
    .filter((e) => e.kind === 'earned' && (e.day || day(e.at)) === date)
    .reduce((n, e) => n + e.amount, 0);
// Idempotent, versioned personal credit, independent of the daily earning cap.
// Called by the repository before persistence, including an authenticated unlock.
export function grantLexStartCredit(s, now = Date.now()) {
  if (!s?.initialized || !Array.isArray(s.users)) return false;
  let changed = false;
  for (const user of s.users.filter((u) => u.active)) {
    const w = wallet(s, user.id);
    if (w.claims['welcome-v1']) continue;
    entry(w, LEX_START_CREDIT, 'welcome', new Date(now).toISOString(), { label: 'Стартовий кредит' });
    w.claims['welcome-v1'] = { amount: LEX_START_CREDIT };
    changed = true;
  }
  return changed;
}
export function lexSnapshot(s, id, now = Date.now()) {
  const w = own(s, id),
    theme = LEX_THEMES.some((t) => t.id === w?.theme) ? w.theme : 'blue';
  return {
    name: LEX_NAME,
    balance: balance(w),
    theme,
    revision: w?.revision || 0,
    earnedToday: earned(w, day(now)),
    dailyLimit: LEX_DAILY_LIMIT,
    themePrice: LEX_THEME_PRICE,
    history: (w?.entries || [])
      .slice(-100)
      .reverse()
      .map(({ id, amount, kind, at, theme, label }) => ({ id, amount, kind, at, theme, label })),
    localOnly: false,
  };
}
export function chooseLexTheme(s, id, data, now = Date.now()) {
  const theme = LEX_THEMES.find((t) => t.id === data.theme);
  if (!theme) throw Error('Оберіть оформлення з маркету.');
  const w = wallet(s, id);
  if (w.theme === theme.id) return;
  if (data.revision !== w.revision) throw Error('Баланс змінився. Оновіть маркет і повторіть вибір.');
  const cost = theme.id === 'blue' ? 0 : LEX_THEME_PRICE;
  if (balance(w) < cost && cost)
    throw Error('Для цього оформлення потрібно ' + LEX_THEME_PRICE + ' LEXсиків.');
  entry(w, -cost, 'theme', new Date(now).toISOString(), { theme: theme.id, label: theme.name });
  w.theme = theme.id;
}
const tables = {
  clients: 'Картка клієнта',
  matters: 'Картка справи',
  hearings: 'Засідання',
  meetings: 'Зустріч',
  tasks: 'Завдання',
  contacts: 'Контакт',
  timeEntries: 'Запис роботи',
  payments: 'Запис оплати',
  bills: 'Рахунок або акт',
};
export function recordLexOperation(before, after, actor, command, fields, now = Date.now()) {
  const at = new Date(now).toISOString(),
    date = day(now),
    type = command.type;
  if (
    ![
      'save',
      'addMatterAction',
      'createBillPair',
      'approveBill',
      'remove',
      'removeBills',
      'restore',
      'retractMatterEntry',
    ].includes(type)
  )
    return;
  const table =
    type === 'addMatterAction' || type === 'retractMatterEntry'
      ? 'matters'
      : ['createBillPair', 'approveBill'].includes(type)
        ? 'bills'
        : command.table;
  const id = command.id || after.lastResult?.id;
  if (!tables[table] || !id) return;
  const old = before[table]?.find((r) => r.id === id),
    record = after[table]?.find((r) => r.id === id);
  let w = own(after, actor.id);
  // Undoing a completion reverses the same award. A later
  // completion restores it, rather than generating a second reward.
  if (table === 'tasks' && old && record) {
    const key = 'complete:' + id,
      completed = record?.status === 'Виконано';
    for (const prior of Object.values(after.lex?.users || {})) {
      const claim = prior.claims[key];
      if (claim && claim.active !== completed) {
        entry(
          prior,
          completed ? claim.amount : -claim.amount,
          completed ? 'restored' : 'corrected',
          at,
          { label: 'Виконання завдання' },
        );
        claim.active = completed;
      }
    }
    const claim = own(after, actor.id)?.claims[key];
    if (record?.assigneeId === actor.id && completed && old.status !== 'Виконано' && !claim) {
      w = wallet(after, actor.id);
      const amount = Math.min(2, LEX_DAILY_LIMIT - earned(w, date));
      if (amount > 0) {
        entry(w, amount, 'earned', at, { label: 'Виконання свого завдання' });
        w.claims[key] = { amount, active: true };
      }
    }
    if (Object.keys(command.data || {}).every((k) => k === 'status')) return;
  }
  if (!record || ['remove', 'removeBills', 'restore', 'retractMatterEntry'].includes(type)) return;
  const keys = fields[table] || [],
    changed = !old || keys.some((k) => JSON.stringify(old[k]) !== JSON.stringify(record[k]));
  if (!changed && type !== 'addMatterAction') return;
  const action = type === 'addMatterAction' ? id + ':action:' + record.version : id;
  const key = table + ':' + action + ':' + date;
  w = wallet(after, actor.id);
  if (w.claims[key] || earned(w, date) >= LEX_DAILY_LIMIT) return;
  entry(w, 1, 'earned', at, { label: type === 'addMatterAction' ? 'Дія у справі' : tables[table] });
  w.claims[key] = { amount: 1 };
}
