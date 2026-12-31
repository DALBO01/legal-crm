export const MODULES = [
  ['dashboard', 'Мій день'],
  ['clients', 'Клієнти'],
  ['matters', 'Справи'],
  ['pulse', 'Пульс'],
  ['hearings', 'Засідання'],
  ['meetings', 'Офіс'],
  ['tasks', 'Завдання'],
  ['documents', 'Документи'],
  ['bills', 'Розрахунки'],
  ['contacts', 'Контакти'],
  ['notes', 'Нотатки'],
  ['enforcements', 'Виконавчі провадження'],
  ['market', 'Маркет'],
];
export const TABLE_MODULE = {
  enforcements: 'enforcements',
  notes: 'notes',
  clients: 'clients',
  matters: 'matters',
  hearings: 'hearings',
  meetings: 'meetings',
  tasks: 'tasks',
  documents: 'documents',
  timeEntries: 'bills',
  bills: 'bills',
  payments: 'bills',
  taskTemplates: 'tasks',
  contacts: 'contacts',
};
export const isOwner = (s, u) => !!u && s.accessControl?.ownerId === u.id;
export const isLeader = (u) => u?.role === 'leader' || u?.adminMode === true;
export const canModule = (u, key) =>
  !!u &&
  key !== 'redaction' &&
  (key === 'market' ||
    (u.role === 'reception'
      ? ['hearings', 'meetings', 'contacts'].includes(key)
      : u.role === 'trainee'
        ? (u.modules || []).includes(key)
        : true));
export const canManageUser = (s, u, target) =>
  !!u &&
  u.role !== 'reception' &&
  u.role !== 'trainee' &&
  (!target ||
    isLeader(u) ||
    (target.creatorId === u.id && ['trainee', 'reception'].includes(target.role)));
export const userForSession = (s, id, context = {}) => {
  const user = s.users.find((x) => x.id === id && x.active);
  if (!user) return undefined;
  return { ...user, ...(context.adminMode === true && isOwner(s, user) ? { adminMode: true } : {}) };
};
