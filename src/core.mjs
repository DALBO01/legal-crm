import {
  FINANCE_FIELDS,
  paymentBalance,
  paymentCredit,
  normalizePayment,
  validateMatterFinance,
  applyFinanceAction,
  withMatterCurrency,
  cents,
} from './calculations.mjs';
import { lexSnapshot, chooseLexTheme, recordLexOperation, grantLexStartCredit } from './lex.mjs';
import { validateCourtLinks, allCourtNumbers, hearingCourtNumber } from './court-links.mjs';
import { ENFORCEMENT_FIELDS, normalizeProceeding, validateProceeding } from './enforcement.mjs';
export const RECORD_FIELDS = {
  enforcements: ENFORCEMENT_FIELDS,
  notes: [
    'title',
    'content',
    'color',
    'tags',
    'visibility',
    'memberIds',
    'editorIds',
    'matterId',
    'clientId',
    'financial',
    'archived',
  ],
  contacts: [
    'name',
    'category',
    'organization',
    'position',
    'phone',
    'email',
    'address',
    'notes',
    'visibility',
  ],
  clients: [
    'name',
    'kind',
    'phone',
    'email',
    'taxId',
    'address',
    'frameworkContract',
    'frameworkContractDate',
    'frameworkContractPath',
  ],
  matters: [
    'title',
    'clientIds',
    'courtNumber',
    'courtStage',
    'courtProceeding',
    'courtPanel',
    'courtLinks',
    'courtDsa',
    'criminalProceedingNumber',
    'criminalProceedingDate',
    'judge',
    'court',
    'area',
    'status',
    'stage',
    'memberIds',
    'responsibleId',
    'description',
    'workingNotes',
    'currency',
    'rate',
    'quoted',
    'agreed',
    'contract',
    'contractMode',
    'contractDate',
    'contractPath',
    'contractClientId',
    'entityId',
    'paymentDueDate',
    'related',
  ],
  hearings: ['matterId', 'start', 'end', 'advocateId', 'court', 'courtNumber', 'location', 'notes'],
  meetings: [
    'title',
    'matterId',
    'room',
    'start',
    'end',
    'participants',
    'participantIds',
    'externalParticipants',
    'notes',
  ],
  tasks: ['matterId', 'title', 'assigneeId', 'due', 'dueTime', 'status', 'priority'],
  documents: ['matterId', 'name', 'category', 'date', 'path', 'financial'],
  timeEntries: ['matterId', 'description', 'date', 'hours', 'rate', 'userId'],
  bills: [
    'matterId',
    'entityId',
    'clientId',
    'date',
    'kind',
    'lines',
    'timeIds',
    'contract',
    'period',
    'previousId',
    'calculationMode',
    'rate',
    'amount',
    'services',
    'distributeHours',
  ],
  payments: ['matterId', 'date', 'amount', 'currency', 'kind', 'description', 'exchangeRate'],
  users: ['name', 'role', 'active', 'initials', 'email', 'modules', 'matterAccess'],
  entities: [
    'name',
    'taxId',
    'iban',
    'bankName',
    'address',
    'signatory',
    'invoicePrefix',
    'actPrefix',
    'invoiceNext',
    'actNext',
    'invoiceTemplate',
    'actTemplate',
    'footer',
  ],
  taskTemplates: ['name', 'items'],
};
import { emptyNoteDoc, normalizeNoteDoc, noteTags } from './note-document.mjs';
import { roundMoney, lineAmount, allocateServiceHours } from './billing-math.mjs';
import { validTaskTime, taskDeadlineAt } from './task-deadline.mjs';
import { sameClientName } from './client-identity.mjs';
import { equivalentContact, validatedContactBatch } from './contact-batch.mjs';
import { validateMatterWorkingNotes } from './matter-working-notes.mjs';
import {
  trackMatterStage,
  addMatterAction,
  retractMatterEntry,
  validateRoadmap,
} from './matter-roadmap.mjs';
import { trackMatterStatus, validateMatterStatusHistory } from './matter-lifecycle.mjs';
import {
  isOwner,
  isLeader,
  canModule,
  canManageUser,
  userForSession,
  TABLE_MODULE,
  MODULES,
} from './access.mjs';
export { isOwner, isLeader, canModule, canManageUser } from './access.mjs';
// The domain has no Electron, browser or server dependencies.
// A future remote repository can implement the same command/snapshot contract.
export const SCHEMA = 1;
export const STATES = ['Відкрита', 'Призупинена', 'Закрита'];
export const TASK_STATES = ['Заплановано', 'У роботі', 'Виконано'];
export const TASK_PRIORITIES = ['Звичайний', 'Високий', 'Терміновий'];
const PREVIOUS_STAGES = [
  'Нова справа',
  'Подано претензію',
  'Подано позов',
  'Подано відзив',
  'Подано відповідь на відзив',
  'Підготовче провадження',
  'Розгляд по суті',
  'Подано апеляцію',
  'Касація',
  'Виконання рішення',
];
export const CRIMINAL_STAGES = [
  'Подано заяву про кримінальне правопорушення',
  'Очікується внесення до ЄРДР',
  'Відомості внесено до ЄРДР',
  'Досудове розслідування',
  'Повідомлено про підозру',
  'Обрання запобіжного заходу',
  'Продовження запобіжного заходу',
  'Оскарження дій або бездіяльності слідчого / прокурора',
  'Ознайомлення з матеріалами досудового розслідування',
  'Обвинувальний акт направлено до суду',
  'Підготовче судове засідання',
  'Судовий розгляд',
  'Вирок ухвалено',
  'Оскарження вироку',
  'Виконання вироку',
  'Кримінальне провадження закрито',
];
export const STAGES = [
  'Нова справа',
  'Досудове врегулювання',
  'Подано претензію',
  'Підготовка позову',
  'Подано позов',
  'Позов залишено без руху',
  'Усунення недоліків позову',
  'Відкрито провадження',
  'Подано відзив',
  'Подано відповідь на відзив',
  'Подано заперечення',
  'Підготовче провадження',
  'Призначено розгляд',
  'Розгляд по суті',
  'Провадження зупинено',
  'Очікується рішення',
  'Рішення ухвалено',
  'Підготовка апеляції',
  'Подано апеляцію',
  'Апеляційний розгляд',
  'Підготовка касації',
  'Подано касацію',
  'Касація',
  'Рішення набрало законної сили',
  'Отримання виконавчого документа',
  'Виконавче провадження',
  'Виконання рішення',
  'Мирова угода',
  'Справу завершено',
  ...CRIMINAL_STAGES,
];
export const canHearingVenue = (u) =>
  !!u && ['leader', 'lawyer'].includes(u.role) && canModule(u, 'hearings');
export const ROOMS = ['Переговорна', 'Кабінет 1', 'Кабінет 2'];
export const TABLES = [
  'users',
  'clients',
  'matters',
  'hearings',
  'meetings',
  'tasks',
  'documents',
  'timeEntries',
  'bills',
  'payments',
  'entities',
  'taskTemplates',
  'contacts',
  'notes',
  'enforcements',
];
const FINANCIAL = ['timeEntries', 'bills', 'payments'];
const uid = () => globalThis.crypto.randomUUID();
const clone = (x) => structuredClone(x);
const clean = (x) => String(x ?? '').trim();
const normalize = (x) =>
  clean(x)
    .toLocaleLowerCase('uk')
    .replace(/[\s()+-]/g, '');
const phoneKey = (x) => {
  const digits = clean(x).replace(/\D/g, '');
  return digits.length === 10 && digits.startsWith('0') ? '38' + digits : digits;
};
const fail = (message, code = 'INVALID', details = {}) => {
  const e = new Error(message);
  e.code = code;
  e.details = details;
  throw e;
};
import { courtNumberKey } from './court-match.mjs';
export { courtNumberKey };
const matterTitleKey = (value) =>
  clean(value)
    .normalize('NFKC')
    .toLocaleLowerCase('uk')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
function similarMatterTitles(a, b) {
  const left = matterTitleKey(a),
    right = matterTitleKey(b);
  if (left === right) return true;
  const x = new Set(left.split(' ')),
    y = new Set(right.split(' '));
  if (Math.min(x.size, y.size) < 3) return false;
  const overlap = [...x].filter((word) => y.has(word)).length;
  return overlap / Math.min(x.size, y.size) >= 0.85 && overlap / Math.max(x.size, y.size) >= 0.6;
}
function checkMatterDuplicate(s, u, r, old, payload) {
  const changed =
    !old ||
    payload.restoring ||
    ['title', 'courtNumber', 'courtLinks', 'criminalProceedingNumber', 'clientIds'].some(
      (k) => JSON.stringify(r[k]) !== JSON.stringify(old[k]),
    );
  if (!changed) return;
  const candidates = [
    ...s.matters.map((record) => ({ record })),
    ...s.trash
      .filter((x) => x.table === 'matters' && new Date(x.expiresAt) > new Date())
      .map((x) => ({ record: x.record, trashId: x.id })),
  ].filter((x) => x.record.id !== r.id);
  const number = courtNumberKey(r.courtNumber);
  const numbers = new Set(allCourtNumbers(r));
  const exact = numbers.size
    ? candidates.filter((x) => allCourtNumbers(x.record).some((n) => numbers.has(n)))
    : [];
  const proceeding = courtNumberKey(r.criminalProceedingNumber),
    sameProceeding = proceeding
      ? candidates.filter(
          (x) =>
            courtNumberKey(x.record.criminalProceedingNumber) === proceeding &&
            x.record.clientIds.some((id) => r.clientIds.includes(id)),
        )
      : [];
  const possible = exact.length
    ? exact
    : sameProceeding.length
      ? sameProceeding
      : candidates.filter(
          (x) =>
            similarMatterTitles(x.record.title, r.title) &&
            x.record.clientIds.some((id) => r.clientIds.includes(id)) &&
            (!number ||
              !courtNumberKey(x.record.courtNumber) ||
              number === courtNumberKey(x.record.courtNumber)),
        );
  if (!possible.length) return;
  const permitted = possible.filter((x) => canMatter(s, u, x.record));
  const details = {
    revision: s.revision,
    restricted: permitted.length < possible.length,
    matters: permitted.map((x) => ({
      id: x.record.id,
      number: x.record.number,
      title: x.record.title,
      courtNumber: x.record.courtNumber,
      criminalProceedingNumber: x.record.criminalProceedingNumber,
      trashId: x.trashId || '',
      canRestore: !!x.trashId && canRemove(s, u, 'matters', x.record),
    })),
  };
  if (exact.length)
    fail(
      'Справа з цим судовим номером уже існує. Використайте наявну справу або зверніться до керівника щодо доступу.',
      'MATTER_DUPLICATE',
      details,
    );
  if (
    payload.duplicateReview?.revision !== s.revision ||
    clean(payload.duplicateReview?.reason).length < 10
  )
    fail(
      'Є схожа справа цього клієнта. Перевірте її перед створенням окремого запису.',
      'MATTER_POSSIBLE_DUPLICATE',
      details,
    );
  r.duplicateReview = {
    reason: clean(payload.duplicateReview.reason).slice(0, 1000),
    by: u.id,
    at: new Date().toISOString(),
  };
}
export function emptyState() {
  return {
    schema: SCHEMA,
    revision: 0,
    initialized: false,
    demo: false,
    ...Object.fromEntries(TABLES.map((x) => [x, []])),
    trash: [],
    audit: [],
    operationReceipts: [],
    workflowVersion: 3,
    settings: {
      firmName: 'Юридична команда',
      stages: [...STAGES],
      areas: ['Цивільна', 'Господарська', 'Адміністративна', 'Кримінальна', 'Консультація'],
      rooms: [...ROOMS],
      bufferMinutes: 15,
    },
    counters: { matter: 0 },
    createdAt: new Date().toISOString(),
  };
}
export function initialize() {
  const s = emptyState();
  s.initialized = true;
  s.users = [{ id: 'owner', name: 'Керівник', role: 'leader', active: true, initials: 'К' }];
  s.accessControl = { ownerId: 'owner' };
  s.entities = [
    {
      id: 'entity-1',
      name: 'Виконавець',
      taxId: '',
      iban: '',
      address: '',
      signatory: '',
      invoicePrefix: 'Р-',
      actPrefix: 'А-',
      invoiceNext: 1,
      actNext: 1,
      invoiceTemplate: 'Рахунок на оплату послуг',
      actTemplate: 'Акт наданих правничих послуг',
      footer: 'Оплата відповідно до договору про надання правничої допомоги.',
    },
  ];
  s.taskTemplates = [
    {
      id: 'template-1',
      name: 'Підготовка позову',
      items: [
        { title: 'Зібрати документи та докази', offset: 0 },
        { title: 'Підготувати проєкт позову', offset: 3 },
        { title: 'Погодити проєкт із клієнтом', offset: 5 },
      ],
    },
  ];

  grantLexStartCredit(s);
  return s;
}
export const currentUser = userForSession;
export const matterById = (s, id) => s.matters.find((x) => x.id === id);
const traineeGrant = (u, m) => u.matterAccess?.find((g) => g.matterId === m?.id);
export const canMatter = (s, u, m) => {
  if (!u || u.role === 'reception' || !m) return false;
  if (u.role === 'trainee') {
    const mentor = currentUser(s, u.creatorId);
    return (
      !!traineeGrant(u, m) &&
      !!mentor &&
      ['leader', 'lawyer'].includes(mentor.role) &&
      canMatter(s, mentor, m)
    );
  }
  return isLeader(u) || m.memberIds.includes(u.id);
};
export const canWriteMatter = (s, u, m) =>
  canMatter(s, u, m) && (u.role !== 'trainee' || traineeGrant(u, m)?.write === true);
export const canFinance = (s, u, m) => {
  if (!canMatter(s, u, m) || !canModule(u, 'bills')) return false;
  if (u.adminMode) return true;
  if (u.role === 'trainee')
    return traineeGrant(u, m)?.finance === true && canFinance(s, currentUser(s, u.creatorId), m);
  return m.memberIds.includes(u.id);
};
export const canClientEdit = (s, u, c) =>
  !!u &&
  u.role !== 'reception' &&
  canModule(u, 'clients') &&
  (u.role === 'trainee'
    ? s.matters.some((m) => m.clientIds.includes(c.id) && canWriteMatter(s, u, m))
    : isLeader(u) ||
      c.creatorId === u.id ||
      s.matters.some((m) => m.clientIds.includes(c.id) && m.memberIds.includes(u.id)));
export const canClientContract = (s, u, c) =>
  !!u &&
  !!c &&
  u.role !== 'reception' &&
  (s.matters.some((m) => m.clientIds.includes(c.id) && canFinance(s, u, m)) ||
    (!s.matters.some((m) => m.clientIds.includes(c.id)) &&
      c.creatorId === u.id &&
      u.role !== 'trainee'));
export function resolveContract(s, m, clientId) {
  const mode = m.contractMode || (m.contract ? 'matter' : 'none');
  if (mode === 'client') {
    const c = s.clients.find((c) => c.id === (m.contractClientId || clientId || m.clientIds[0]));
    return {
      mode,
      clientId: c?.id,
      number: c?.frameworkContract || '',
      date: c?.frameworkContractDate || '',
      path: c?.frameworkContractPath || '',
    };
  }
  return {
    mode,
    number: mode === 'matter' ? m.contract || '' : '',
    date: mode === 'matter' ? m.contractDate || '' : '',
    path: mode === 'matter' ? m.contractPath || '' : '',
  };
}
export const contractLabel = (contract) =>
  [
    contract.number,
    contract.date ? 'від ' + new Date(contract.date + 'T12:00:00').toLocaleDateString('uk-UA') : '',
  ]
    .filter(Boolean)
    .join(' ');
export const canManageTeam = (u, m) =>
  u?.role !== 'trainee' && (isLeader(u) || (m.creatorId === u?.id && m.memberIds.includes(u.id)));
export const canTaskEdit = (s, u, t) =>
  !!u &&
  u.role !== 'reception' &&
  canModule(u, 'tasks') &&
  (isLeader(u) || t.creatorId === u.id || t.assigneeId === u.id) &&
  (!t.matterId || canWriteMatter(s, u, matterById(s, t.matterId)));
export const canContactView = (u, c) =>
  !!u && canModule(u, 'contacts') && (c.visibility === 'shared' || c.creatorId === u.id);
export const canContactEdit = (u, c) =>
  !!u && u.role !== 'reception' && canContactView(u, c) && (c.creatorId === u.id || isLeader(u));
export function canNoteView(s, u, n) {
  if (!u || !n || !canModule(u, 'notes') || u.role === 'reception') return false;
  if (n.visibility === 'private' && n.creatorId !== u.id) return false;
  if (n.visibility === 'shared' && n.creatorId !== u.id && !n.memberIds?.includes(u.id)) return false;
  if (n.matterId && !canMatter(s, u, matterById(s, n.matterId))) return false;
  if (n.financial && (!n.matterId || !canFinance(s, u, matterById(s, n.matterId)))) return false;
  if (n.clientId && !s.clients.some((c) => c.id === n.clientId)) return false;
  return true;
}
export const canNoteEdit = (s, u, n) =>
  canNoteView(s, u, n) &&
  (n.creatorId === u.id || n.editorIds?.includes(u.id)) &&
  (!n.matterId || canWriteMatter(s, u, matterById(s, n.matterId)));
export const balance = (s, m) => paymentBalance(s.payments, m);
export function snapshot(s, actorId, context = {}) {
  const u = currentUser(s, actorId, context);
  if (!u) fail('Профіль деактивовано. Оберіть активного користувача.', 'ACCESS');
  const out = {
    schema: s.schema,
    revision: s.revision,
    initialized: s.initialized,
    demo: s.demo,
    actor: clone(u),
    users: s.users.map((x) => {
      const common = { id: x.id, name: x.name, role: x.role, active: x.active, initials: x.initials };
      return canManageUser(s, u, x) ? { ...clone(x), canManage: true } : { ...common, canManage: false };
    }),
    settings: clone(s.settings),
    clients: [],
    matters: [],
    hearings: [],
    meetings: [],
    tasks: [],
    documents: [],
    timeEntries: [],
    bills: [],
    payments: [],
    entities: [],
    taskTemplates: [],
    contacts: [],
    notes: [],
    enforcements: [],
    trash: [],
    audit: [],
  };
  out.lex = lexSnapshot(s, u.id);
  out.permissions = {
    modules: MODULES.filter(([key]) => key !== 'documents' && canModule(u, key)).map(([key]) => key),
    canAddUsers: canManageUser(s, u),
    canConfigure: isLeader(u),
  };
  if (isOwner(s, u)) out.adminAccess = { available: true, enabled: u.adminMode === true };
  if (u.adminMode) out.audit = clone(s.audit).reverse();
  out.notes = (s.notes || [])
    .filter((n) => canNoteView(s, u, n))
    .map((n) => ({
      ...clone(n),
      canEdit: canNoteEdit(s, u, n),
      canShare: n.creatorId === u.id,
      pinned: n.pinnedBy?.includes(u.id) || false,
    }));
  out.contacts = (s.contacts || [])
    .filter((c) => canContactView(u, c))
    .map((c) => ({ ...clone(c), canEdit: canContactEdit(u, c) }));
  if (u.role !== 'reception') {
    out.clients = (canModule(u, 'clients') ? s.clients : [])
      .filter(
        (c) =>
          u.role !== 'trainee' ||
          s.matters.some((m) => m.clientIds.includes(c.id) && canMatter(s, u, m)),
      )
      .map((c) => {
        const a = {
          ...clone(c),
          canEdit: canClientEdit(s, u, c),
          canContract: canClientContract(s, u, c),
        };
        if (!a.canContract)
          for (const key of ['frameworkContract', 'frameworkContractDate', 'frameworkContractPath'])
            delete a[key];
        return a;
      });
    out.matters = s.matters
      .filter((m) => canMatter(s, u, m))
      .map((m) => {
        const a = clone(m);
        a.canWrite = canWriteMatter(s, u, m);
        if (!canModule(u, 'matters')) a.folders = [];
        a.canEdit = canModule(u, 'matters') && canWriteMatter(s, u, m);
        a.canFinance = canFinance(s, u, m);
        a.canManageTeam = canManageTeam(u, m);
        a.canDelete = isLeader(u) || (m.creatorId === u.id && m.memberIds.includes(u.id));
        if (!a.canFinance) for (const key of [...FINANCE_FIELDS, 'contractPath']) delete a[key];
        else {
          a.balance = balance(s, m);
          a.resolvedContract = resolveContract(s, m);
        }
        return a;
      });
    if (canModule(u, 'enforcements'))
      for (const record of s.enforcements || []) {
        const m = matterById(s, record.matterId);
        if (!canMatter(s, u, m)) continue;
        const row = {
          ...clone(record),
          canEdit: canWriteMatter(s, u, m),
          canFinance: canFinance(s, u, m),
          canDelete: canRemove(s, u, 'enforcements', record),
        };
        if (!row.canFinance) delete row.debt;
        out.enforcements.push(row);
      }
    out.tasks = (canModule(u, 'tasks') ? s.tasks : [])
      .filter((t) =>
        t.matterId
          ? canMatter(s, u, matterById(s, t.matterId))
          : isLeader(u) || t.creatorId === u.id || t.assigneeId === u.id,
      )
      .map((t) => ({
        ...clone(t),
        canEdit: canTaskEdit(s, u, t),
        canDelete: canRemove(s, u, 'tasks', t),
      }));
    out.documents = (canModule(u, 'documents') ? s.documents : [])
      .filter(
        (d) =>
          canMatter(s, u, matterById(s, d.matterId)) &&
          (!d.financial || canFinance(s, u, matterById(s, d.matterId))),
      )
      .map((d) => ({ ...clone(d), canEdit: canWriteMatter(s, u, matterById(s, d.matterId)) }));
    for (const table of FINANCIAL)
      out[table] = s[table].filter((x) => canFinance(s, u, matterById(s, x.matterId))).map(clone);
    out.bills = out.bills.map((b) => {
      const paired = s.bills.find(
          (x) => x.id === b.pairedBillId && x.pairedBillId === b.id && x.pairId === b.pairId,
        ),
        canDelete = canRemove(s, u, 'bills', b);
      return {
        ...b,
        canDelete,
        canDeletePair: (canDelete && !!paired && canRemove(s, u, 'bills', paired)) || false,
      };
    });
    if (out.matters.some((m) => m.canFinance) || isLeader(u)) out.entities = clone(s.entities);
    out.taskTemplates = canModule(u, 'tasks') ? clone(s.taskTemplates) : [];
    out.trash = s.trash
      .filter((x) =>
        x.table === 'matters'
          ? canMatter(s, u, x.record) && (isLeader(u) || x.record.creatorId === u.id)
          : canRemove(s, u, x.table, x.record),
      )
      .map((x) => ({
        id: x.id,
        table: x.table,
        name:
          x.table === 'enforcements'
            ? 'ВП ' + (x.record.number ? '№ ' + x.record.number : x.record.document)
            : x.table === 'bills'
              ? (x.record.kind === 'act' ? 'Акт' : 'Рахунок') +
                ' ' +
                (x.record.number || '· чернетка') +
                ' · ' +
                (matterById(s, x.record.matterId)?.number || '')
              : x.record.title || x.record.name || 'Запис',
        ...(x.table === 'notes' ? { record: clone(x.record) } : {}),
        deletedAt: x.deletedAt,
        expiresAt: x.expiresAt,
      }));
  }
  if (u.role === 'trainee' && !canModule(u, 'clients'))
    out.clients = s.clients
      .filter((c) => out.matters.some((m) => m.clientIds.includes(c.id)))
      .map((c) => ({ id: c.id, name: c.name, kind: c.kind, canEdit: false, canContract: false }));
  out.hearings = (canModule(u, 'hearings') ? s.hearings : []).map((h) => {
    const m = matterById(s, h.matterId);
    const full = canMatter(s, u, m);
    return full
      ? {
          ...clone(h),
          ...(hearingCourtNumber(h, m) ? { courtNumber: hearingCourtNumber(h, m) } : {}),
          canEdit: canWriteMatter(s, u, m),
          canDelete: canWriteMatter(s, u, m) && (isLeader(u) || h.creatorId === u.id),
        }
      : {
          id: h.id,
          start: h.start,
          end: h.end,
          advocateId: h.advocateId,
          ...(canHearingVenue(u) ? { court: h.court || m?.court || '' } : {}),
          restricted: true,
        };
  });
  out.meetings = (canModule(u, 'meetings') ? s.meetings : []).map((e) => {
    const full = u.role !== 'reception' && (!e.matterId || canMatter(s, u, matterById(s, e.matterId)));
    const a = {
      id: e.id,
      start: e.start,
      end: e.end,
      room: e.room,
      participants: e.participants,
      participantIds: clone(e.participantIds || []),
      externalParticipants: e.externalParticipants,
      creatorId: e.creatorId,
      version: e.version,
      canEdit:
        u.role !== 'reception' &&
        canModule(u, 'meetings') &&
        (isLeader(u) || e.creatorId === u.id) &&
        (!e.matterId || canWriteMatter(s, u, matterById(s, e.matterId))),
    };
    if (full) Object.assign(a, { title: e.title, matterId: e.matterId, notes: e.notes });
    else a.restricted = true;
    return a;
  });
  return out;
}
function need(condition, message = 'Недостатньо прав для цієї дії.') {
  if (!condition) fail(message, 'ACCESS');
}
function required(value, label) {
  if (!clean(value)) fail(`Заповніть поле «${label}».`, 'INVALID', { label });
}
function number(value, label, { min = 0, nullable = false } = {}) {
  if (nullable && (value === '' || value === null || value === undefined)) return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < min)
    fail(`Поле «${label}» має бути числом від ${min}.`, 'INVALID', { label });
  return n;
}
function dateValid(v, label) {
  if (!v || !Number.isFinite(new Date(v).getTime()))
    fail(`Укажіть коректну дату «${label}».`, 'INVALID', { label });
}
function contractDateValid(value) {
  if (
    value &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(new Date(value).getTime()) ||
      new Date(value).toISOString().slice(0, 10) !== value)
  )
    fail('Перевірте дату підписання договору.');
}
function contractPathValid(value) {
  if (value && !/^https:\/\//i.test(value)) fail('Для договору потрібне HTTPS-посилання.');
}
export function canRemove(s, u, table, r) {
  if (
    !u ||
    u.role === 'reception' ||
    (TABLE_MODULE[table] && !canModule(u, TABLE_MODULE[table])) ||
    (r.matterId && !canWriteMatter(s, u, matterById(s, r.matterId)))
  )
    return false;
  if (table === 'notes')
    return (
      canNoteView(s, u, r) &&
      r.creatorId === u.id &&
      (!r.matterId || canWriteMatter(s, u, matterById(s, r.matterId)))
    );
  if (table === 'clients' || table === 'users' || table === 'entities') return isLeader(u);
  if (table === 'matters')
    return canMatter(s, u, r) && (isLeader(u) || (r.creatorId === u.id && r.memberIds.includes(u.id)));
  if (table === 'enforcements')
    return canFinance(s, u, matterById(s, r.matterId)) && (isLeader(u) || r.creatorId === u.id);
  if (table === 'hearings')
    return canMatter(s, u, matterById(s, r.matterId)) && (isLeader(u) || r.creatorId === u.id);
  if (table === 'meetings') return isLeader(u) || r.creatorId === u.id;
  if (table === 'tasks') return canTaskEdit(s, u, r);
  if (table === 'contacts') return canContactEdit(u, r);
  if (FINANCIAL.includes(table)) return canFinance(s, u, matterById(s, r.matterId));
  if (table === 'documents')
    return (
      canMatter(s, u, matterById(s, r.matterId)) &&
      (!r.financial || canFinance(s, u, matterById(s, r.matterId)))
    );
  return table === 'taskTemplates' && u.role !== 'reception';
}
function validate(s, u, table, r, old, payload) {
  need(u.role !== 'reception');
  if (TABLE_MODULE[table]) need(canModule(u, TABLE_MODULE[table]));
  if (r.matterId) need(canWriteMatter(s, u, matterById(s, r.matterId)));
  if (table === 'notes') {
    if (old) need(canNoteEdit(s, u, old));
    r.color = ['blue', 'yellow', 'green', 'rose', 'purple'].includes(r.color) ? r.color : 'blue';
    r.title = clean(r.title) || 'Нова нотатка';
    if (r.title.length > 250) fail('Назва нотатки завелика.');
    if (!['private', 'shared'].includes(r.visibility)) fail('Оберіть видимість нотатки.');
    const accessKeys = ['visibility', 'memberIds', 'editorIds', 'matterId', 'clientId', 'financial'];
    if (old && old.creatorId !== u.id)
      for (const key of accessKeys)
        if (JSON.stringify(r[key] ?? null) !== JSON.stringify(old[key] ?? null))
          need(false, 'Лише автор керує доступом і прив’язкою нотатки.');
    if (r.clientId && !s.clients.some((c) => c.id === r.clientId)) fail('Клієнта не знайдено.');
    if (r.matterId && r.clientId && !matterById(s, r.matterId).clientIds.includes(r.clientId))
      fail('Клієнт не належить обраній справі.');
    if (r.financial) {
      need(!!r.matterId && canFinance(s, u, matterById(s, r.matterId)));
    }
    if ([r.memberIds, r.editorIds, r.tags].some((v) => v !== undefined && !Array.isArray(v)))
      fail('Перевірте учасників і теги нотатки.');
    r.memberIds = [...new Set(r.memberIds || [])];
    r.editorIds = [...new Set(r.editorIds || [])];
    if (r.visibility === 'private') {
      r.memberIds = [];
      r.editorIds = [];
    }
    for (const id of r.memberIds) {
      const target = currentUser(s, id);
      need(
        target && target.role !== 'reception' && canModule(target, 'notes'),
        'Учасник не має доступу до нотаток.',
      );
      if (r.matterId) need(canMatter(s, target, matterById(s, r.matterId)));
      if (r.financial) need(canFinance(s, target, matterById(s, r.matterId)));
    }
    if (r.editorIds.some((id) => !r.memberIds.includes(id))) fail('Редактор має бути серед учасників.');
    r.content = normalizeNoteDoc(r.content || emptyNoteDoc());
    r.tags = noteTags(r.content, r.tags || []);
    r.archived = r.archived === true;
    r.financial = r.financial === true;
    r.history = old?.history || [];
    if (
      old &&
      (old.visibility !== r.visibility || JSON.stringify(old.memberIds) !== JSON.stringify(r.memberIds))
    )
      r.history = [];
    if (
      old &&
      old.visibility === r.visibility &&
      JSON.stringify(old.memberIds) === JSON.stringify(r.memberIds) &&
      JSON.stringify(old.content) !== JSON.stringify(r.content)
    ) {
      const latest = r.history.at(-1);
      if (!latest || Date.now() - new Date(latest.at).getTime() > 60000)
        r.history = [...r.history, { at: old.updatedAt, title: old.title, content: old.content }].slice(
          -15,
        );
    }
  }
  if (table === 'contacts') {
    if (old) need(canContactEdit(u, old));
    required(r.name, 'ПІБ / назва');
    if (!clean(r.phone) && !clean(r.email)) fail('Додайте телефон або електронну пошту.');
    if (!['shared', 'private'].includes(r.visibility)) fail('Оберіть видимість контакту.');
    if (old && old.creatorId !== u.id)
      need(r.visibility === old.visibility, 'Змінювати видимість контакту може лише його автор.');
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) fail('Перевірте електронну пошту.');
  }
  if (table === 'enforcements') {
    const m = matterById(s, r.matterId);
    need(canWriteMatter(s, u, m), 'Оберіть доступну справу.');
    need(
      !old || old.matterId === r.matterId,
      'Не можна перенести виконавче провадження до іншої справи.',
    );
    if (Object.hasOwn(payload.data || {}, 'debt'))
      need(canFinance(s, u, m), 'Суми стягнення доступні за наявності фінансових прав у справі.');
    normalizeProceeding(r);
    if (
      r.number &&
      s.enforcements.some((x) => x.id !== r.id && x.matterId === r.matterId && x.number === r.number)
    )
      fail('У цій справі вже є виконавче провадження з таким номером.');
  }
  if (old && ['hearings', 'documents', ...FINANCIAL].includes(table)) {
    const previousMatter = matterById(s, old.matterId);
    need(canWriteMatter(s, u, previousMatter));
    if (FINANCIAL.includes(table) || (table === 'documents' && old.financial))
      need(canFinance(s, u, previousMatter));
  }
  if (table === 'clients') {
    if (old) need(canClientEdit(s, u, old));
    required(r.name, 'ПІБ / назва');
    if (!clean(r.phone) && !clean(r.email)) fail('Додайте телефон або електронну пошту.');
    if (old && !canClientContract(s, u, old))
      for (const key of ['frameworkContract', 'frameworkContractDate', 'frameworkContractPath'])
        if (Object.hasOwn(payload.data, key) && payload.data[key] !== old[key])
          need(false, 'Договір клієнта доступний лише безпосередньо залученим юристам.');
    contractDateValid(r.frameworkContractDate);
    contractPathValid(r.frameworkContractPath);
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) fail('Перевірте електронну пошту.');
    const others = s.clients.filter((x) => x.id !== r.id);
    if (r.taxId && others.some((x) => normalize(x.taxId) === normalize(r.taxId)))
      fail('Цей ідентифікаційний номер уже є в іншого клієнта. Відкрийте наявну картку.', 'DUPLICATE');
    const possible = others.filter(
      (x) =>
        (r.phone && phoneKey(x.phone) === phoneKey(r.phone)) ||
        (r.email && normalize(x.email) === normalize(r.email)) ||
        sameClientName(x.name, r.name),
    );
    if (possible.length && !payload.allowPossibleDuplicate)
      fail('Є схожі клієнти. Перевірте збіг або підтвердьте, що це інша особа.', 'POSSIBLE_DUPLICATE', {
        clients: possible.map((x) => ({ id: x.id, name: x.name })),
      });
  }
  if (table === 'matters') {
    validateMatterWorkingNotes(r.workingNotes);
    validateCourtLinks(r);
    need(u.role !== 'trainee' || (!!old && canWriteMatter(s, u, old)));
    if (old) need(canWriteMatter(s, u, old));
    required(r.title, 'Назва справи');
    if (!Array.isArray(r.clientIds) || !r.clientIds.length) fail('Оберіть хоча б одного клієнта.');
    if (r.clientIds.some((id) => !s.clients.some((c) => c.id === id))) fail('Клієнта не знайдено.');
    if (!Array.isArray(r.memberIds) || !r.memberIds.length)
      fail('У справі має бути хоча б один учасник.');
    if (r.memberIds.some((id) => !currentUser(s, id) || currentUser(s, id).role === 'reception'))
      fail('До команди можна додати лише активних юристів і керівників.');
    if (!r.memberIds.includes(r.responsibleId)) fail('Відповідальний має бути в команді справи.');
    if (r.criminalProceedingNumber !== undefined) {
      if (typeof r.criminalProceedingNumber !== 'string')
        fail('Номер кримінального провадження має бути текстом.');
      r.criminalProceedingNumber = r.criminalProceedingNumber
        .trim()
        .replace(/^№\s*/u, '')
        .replace(/\s+/gu, '');
      if (r.criminalProceedingNumber && !/^[0-9]{1,40}$/u.test(r.criminalProceedingNumber))
        fail('Номер кримінального провадження має містити лише цифри, до 40 символів.');
    }
    if (
      r.criminalProceedingDate &&
      (!/^\d{4}-\d{2}-\d{2}$/u.test(r.criminalProceedingDate) ||
        !Number.isFinite(Date.parse(r.criminalProceedingDate)) ||
        new Date(r.criminalProceedingDate).toISOString().slice(0, 10) !== r.criminalProceedingDate)
    )
      fail('Перевірте дату реєстрації кримінального провадження.');
    if (!STATES.includes(r.status)) fail('Невідомий стан справи.');
    checkMatterDuplicate(s, u, r, old, payload);
    if (old && JSON.stringify([...r.memberIds].sort()) !== JSON.stringify([...old.memberIds].sort())) {
      need(canManageTeam(u, old));
      const addedLeaders = r.memberIds.filter(
        (id) => !old.memberIds.includes(id) && isLeader(currentUser(s, id)),
      );
      if (addedLeaders.length)
        need(
          canFinance(s, u, old),
          'Додавання керівника до фінансової команди має підтвердити чинний учасник справи.',
        );
    }
    if (!old && !isLeader(u) && !r.memberIds.includes(u.id))
      fail('Автор нової справи має бути в її команді.');
    if (
      !old &&
      isLeader(u) &&
      !u.adminMode &&
      !r.memberIds.includes(u.id) &&
      r.memberIds.some((id) => isLeader(currentUser(s, id)))
    )
      fail(
        'Створіть справу з власною участю або без іншого керівника; його участь згодом підтвердить команда.',
      );
    const financialKeys = [...FINANCE_FIELDS, 'contractPath'];
    if (old && !canFinance(s, u, old)) {
      for (const key of financialKeys)
        if (Object.hasOwn(payload.data, key) && payload.data[key] !== old[key])
          need(false, 'Фінансові поля доступні лише команді цієї справи.');
    } else {
      if (r.contractMode && !['none', 'client', 'matter'].includes(r.contractMode))
        fail('Оберіть варіант договору.');
      if (r.contractMode === 'client' && r.contractClientId && !r.clientIds.includes(r.contractClientId))
        fail('Рамковий договір має належати клієнту цієї справи.');
      contractDateValid(r.contractDate);
      contractPathValid(r.contractPath);
      r.rate = number(r.rate, 'Ставка', { nullable: true });
      r.quoted = number(r.quoted, 'Озвучена сума', { nullable: true });
      r.agreed = number(r.agreed, 'Погоджена сума', { nullable: true });
      if (!['UAH', 'USD', 'EUR'].includes(r.currency)) fail('Оберіть валюту справи.');
      Object.assign(r, withMatterCurrency(s, old, r));
      validateMatterFinance(r);
    }
  }
  if (['hearings', 'tasks', 'documents', ...FINANCIAL].includes(table)) {
    const m = matterById(s, r.matterId);
    if (table === 'tasks' && !r.matterId) need(!old || canTaskEdit(s, u, old));
    else need(canMatter(s, u, m), 'Оберіть доступну справу.');
    if (FINANCIAL.includes(table) || (table === 'documents' && r.financial))
      need(canFinance(s, u, m), 'Фінанси доступні лише учасникам цієї справи.');
  }
  if (table === 'hearings') {
    const a = currentUser(s, r.advocateId);
    if (!isLeader(a)) fail('Оберіть одного активного адвоката-керівника.');
    required(r.court, 'Суд');
    if (
      r.courtNumber &&
      r.courtNumber !== old?.courtNumber &&
      !allCourtNumbers(matterById(s, r.matterId)).includes(courtNumberKey(r.courtNumber))
    )
      fail('Оберіть номер судової справи з картки.');
  }
  if (table === 'hearings' || (table === 'meetings' && (r.start || r.end))) {
    const minutes = table === 'meetings' ? 15 : 30;
    if (r.start && !r.end && Number.isFinite(new Date(r.start).getTime()))
      r.end = new Date(new Date(r.start).getTime() + minutes * 60000).toISOString();
    dateValid(r.start, 'Початок');
    dateValid(r.end, 'Завершення');
    if (new Date(r.end) - new Date(r.start) < minutes * 60000)
      fail(`Мінімальна тривалість ${table === 'meetings' ? 'зустрічі — 15' : 'засідання — 30'} хвилин.`);
  }
  if (table === 'hearings' && !payload.confirmPersonConflict) {
    const hits = s.hearings.filter(
      (x) =>
        x.id !== r.id &&
        x.advocateId === r.advocateId &&
        new Date(x.start) < new Date(r.end) &&
        new Date(x.end) > new Date(r.start),
    );
    if (hits.length)
      fail('У цього адвоката вже є засідання в цей час. Зберегти попри накладання?', 'PERSON_CONFLICT');
  }
  if (table === 'meetings') {
    if (old) need(isLeader(u) || old.creatorId === u.id);
    r.start = clean(r.start);
    r.end = clean(r.end);
    r.title = clean(r.title) || 'Зустріч';
    if (r.participantIds !== undefined && !Array.isArray(r.participantIds))
      fail('Перевірте учасників зустрічі.');
    r.participantIds = [...new Set([r.creatorId, ...(r.participantIds || [])])];
    if (
      r.participantIds.some(
        (id) => !s.users.some((x) => x.id === id && (x.active || id === r.creatorId)),
      )
    )
      fail('Учасник недоступний.');
    r.externalParticipants = clean(r.externalParticipants ?? r.participants);
    r.participants = [
      ...r.participantIds.map((id) => s.users.find((x) => x.id === id)?.name),
      r.externalParticipants,
    ]
      .filter(Boolean)
      .join(', ');
    if (!s.settings.rooms.includes(r.room)) fail('Оберіть приміщення.');
    if (r.matterId && (!old || old.matterId !== r.matterId))
      need(canMatter(s, u, matterById(s, r.matterId)));
    if (old?.matterId && !canMatter(s, u, matterById(s, old.matterId)))
      for (const key of ['notes', 'title'])
        if (Object.hasOwn(payload.data, key) && payload.data[key] !== old[key])
          need(false, 'Деталі цієї справи вже недоступні.');
    const pad = s.settings.bufferMinutes * 60000;
    const hit = s.meetings.find(
      (x) =>
        x.id !== r.id &&
        x.room === r.room &&
        new Date(x.start).getTime() < new Date(r.end).getTime() + pad &&
        new Date(x.end).getTime() + pad > new Date(r.start).getTime(),
    );
    if (r.start && hit)
      fail(
        'Приміщення зайняте. Між бронюваннями потрібно щонайменше 15 хвилин. Оберіть інший час або кімнату.',
        'ROOM_CONFLICT',
      );
  }
  if (table === 'tasks') {
    if (old) need(canTaskEdit(s, u, old));
    required(r.title, 'Завдання');
    dateValid(r.due, 'Строк');
    if (!validTaskTime(r.dueTime) || (r.dueTime && taskDeadlineAt(r) === null))
      fail('Перевірте час строку завдання.', 'INVALID', { field: 'dueTime' });
    if (!TASK_STATES.includes(r.status)) fail('Невідомий стан завдання.');
    r.priority ??= TASK_PRIORITIES[0];
    if (!isLeader(u) && old && old.creatorId !== u.id)
      need(
        r.priority === (old.priority || TASK_PRIORITIES[0]),
        'Пріоритет призначеного завдання встановлює керівник.',
      );
    if (!TASK_PRIORITIES.includes(r.priority)) fail('Оберіть пріоритет завдання.');
    if (!isLeader(u))
      need(
        old ? r.assigneeId === old.assigneeId : r.assigneeId === u.id,
        'Юрист створює завдання лише для себе. Призначати або змінювати виконавця може керівник.',
      );
    if (!currentUser(s, r.assigneeId) || currentUser(s, r.assigneeId).role === 'reception')
      fail('Оберіть активного виконавця.');
    if (r.matterId && !canMatter(s, currentUser(s, r.assigneeId), matterById(s, r.matterId)))
      fail('Виконавець має мати доступ до справи.');
  }
  if (table === 'documents') {
    required(r.name, 'Назва документа');
    required(r.path, 'Файл або посилання');
  }
  if (table === 'timeEntries') {
    required(r.description, 'Послуга');
    dateValid(r.date, 'Дата роботи');
    r.hours = number(r.hours, 'Години', { min: 0.0001 });
    r.rate = number(r.rate, 'Ставка', { min: 0.01 });
    if (!matterById(s, r.matterId).memberIds.includes(r.userId))
      fail('Виконавець має бути в команді справи.');
    if (old && s.bills.some((b) => b.status === 'Затверджено' && b.timeIds?.includes(old.id)))
      fail('Запис включений у затверджений документ. Створіть новий запис замість зміни.');
  }
  if (table === 'payments') {
    dateValid(r.date, 'Дата оплати');
    const m = matterById(s, r.matterId);
    r.amount = number(r.amount, 'Сума', { min: 0.01 });
    if (old && old.matterId !== r.matterId) fail('Оплату не можна переносити до іншої справи.');
    Object.assign(r, normalizePayment(r, m));
    if (r.currency === m.currency) delete r.exchangeRate;
    const ledger = [...s.payments.filter((x) => x.matterId === r.matterId && x.id !== r.id), r];
    if (ledger.reduce((n, x) => n + (x.kind === 'refund' ? -1 : 1) * cents(paymentCredit(x, m)), 0) < 0)
      fail('Повернення перевищує чисту суму внесених оплат. Зміна не збережена.');
  }
  if (table === 'bills') {
    if (old?.status === 'Затверджено')
      fail('Затверджений документ незмінний. Створіть нову версію.', 'IMMUTABLE');
    if (!['invoice', 'act'].includes(r.kind)) fail('Оберіть тип документа.');
    if (!s.entities.some((x) => x.id === r.entityId)) fail('Оберіть ФОП / АО.');
    const m = matterById(s, r.matterId);
    if (!m.clientIds.includes(r.clientId)) fail('Платник має бути клієнтом цієї справи.');
    dateValid(r.date, 'Дата документа');
    r.calculationMode ||= 'detailed';
    if (!['total', 'detailed'].includes(r.calculationMode)) fail('Оберіть спосіб розрахунку.');
    if (r.calculationMode === 'total') {
      required(r.amount, 'Сума');
      r.rate = roundMoney(number(r.rate, 'Ставка за годину', { min: 0.01 }));
      r.amount = roundMoney(number(r.amount, 'Сума'));
      if (!Array.isArray(r.services) || !r.services.length) fail('Додайте хоча б одну послугу.');
      r.services = r.services.map((x) => ({
        description: clean(x.description),
        fixed: x.fixed === true,
        hours: x.fixed === true ? number(x.hours, 'Години послуги') : 0,
      }));
      if (r.services.some((x) => !x.description)) fail('Укажіть назву кожної послуги.');
      r.distributeHours = r.distributeHours === true;
      if (r.distributeHours) {
        try {
          r.services = allocateServiceHours(r.services, r.amount, r.rate);
        } catch (error) {
          fail(error.message);
        }
      }
      r.lines = [
        {
          description: r.services.map((x) => x.description).join('; '),
          rate: r.rate,
          amount: r.amount,
          hours: r.amount / r.rate,
        },
      ];
    } else {
      if (!Array.isArray(r.lines) || !r.lines.length) fail('Додайте хоча б одну послугу.');
      r.lines = r.lines.map((x) => {
        const rate = number(x.rate, 'Ставка', { min: 0.01 }),
          hasAmount = Object.hasOwn(x, 'amount');
        if (hasAmount) required(x.amount, 'Сума послуги');
        const amount = hasAmount
          ? roundMoney(number(x.amount, 'Сума послуги'))
          : roundMoney(number(x.hours, 'Години', { min: 0.0001 }) * rate);
        return {
          ...x,
          description: clean(x.description),
          rate,
          amount,
          hours: hasAmount ? amount / rate : Number(x.hours),
        };
      });
      delete r.rate;
      delete r.amount;
      delete r.services;
      delete r.distributeHours;
    }
    if (r.lines.some((x) => !x.description)) fail('У кожного рядка має бути назва послуги.');
    r.currency = m.currency;
    r.total = roundMoney(r.lines.reduce((n, x) => n + lineAmount(x), 0));
    if (!Number.isSafeInteger(Math.round(r.total * 100)))
      fail('Сума документа завелика для точного розрахунку. Перевірте години та ставку.');
    r.status = 'Чернетка';
    r.number = '';
  }
  if (table === 'users') {
    need(canManageUser(s, u, old));
    required(r.name, 'Ім’я');
    if (!['leader', 'lawyer', 'trainee', 'reception'].includes(r.role)) fail('Невідома роль.');
    if (!isLeader(u))
      need(['trainee', 'reception'].includes(r.role), 'Юрист може додати лише стажера або рецепцію.');
    if (old?.id === u.id)
      need(
        r.active !== false && r.role === old.role,
        'Власний профіль не можна деактивувати або змінити його роль.',
      );
    if (isOwner(s, r))
      need(r.active !== false && r.role === 'leader', 'Власник має залишатися активним керівником.');
    if (
      old?.role === 'leader' &&
      (!r.active || r.role !== 'leader') &&
      !s.users.some((x) => x.id !== r.id && x.role === 'leader' && x.active)
    )
      fail('Потрібен хоча б один активний керівник.');
    r.active = r.active !== false;
    r.email = clean(r.email);
    if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) fail('Перевірте електронну пошту.');
    if (r.email && s.users.some((x) => x.id !== r.id && normalize(x.email) === normalize(r.email)))
      fail('Ця електронна пошта вже є в іншого профілю.');

    if (r.role === 'trainee') {
      const mentor = currentUser(s, r.creatorId);
      need(mentor && ['leader', 'lawyer'].includes(mentor.role));
      if (
        !Array.isArray(r.modules) ||
        r.modules.some((key) => !MODULES.some(([known]) => known === key) || !canModule(mentor, key))
      )
        fail('Оберіть доступні розділи стажера.');
      r.modules = [...new Set(r.modules)];
      if (!Array.isArray(r.matterAccess)) fail('Перевірте доступ до справ.');
      const before = old?.matterAccess || [];
      r.matterAccess = r.matterAccess.map((g) => {
        const m = matterById(s, g.matterId);
        need(
          canMatter(s, u, m) && canMatter(s, mentor, m),
          'Не можна надати доступ до недоступної справи.',
        );
        const finance = g.finance === true;
        const prior = before.find((x) => x.matterId === m.id);
        if (finance && (!prior?.finance || !prior)) need(canFinance(s, u, m));
        if (finance) need(canFinance(s, mentor, m));
        return { matterId: m.id, write: g.write === true, finance };
      });
      if (new Set(r.matterAccess.map((g) => g.matterId)).size !== r.matterAccess.length)
        fail('Справа повторюється у доступах.');
    } else {
      delete r.modules;
      delete r.matterAccess;
    }
  }
  if (table === 'entities') {
    need(isLeader(u));
    required(r.name, 'Назва');
    r.invoiceNext = number(r.invoiceNext || 1, 'Наступний номер', { min: 1 });
    r.actNext = number(r.actNext || 1, 'Наступний номер акта', { min: 1 });
  }
  if (table === 'taskTemplates') {
    required(r.name, 'Назва шаблону');
    if (!r.items?.length || r.items.some((x) => !clean(x.title) || !Number.isInteger(Number(x.offset))))
      fail('Додайте завдання та цілу кількість днів від опорної дати.');
  }
}
function saveRecord(s, u, table, id, data, command) {
  if (!TABLES.includes(table)) fail('Невідома таблиця.');
  const old = id ? s[table].find((x) => x.id === id) : null;
  if (id && !old) fail('Запис уже видалено. Оновіть екран.', 'NOT_FOUND');
  if (old && command.version !== undefined && command.version !== old.version)
    fail('Запис змінився після відкриття. Оновіть його перед збереженням.', 'VERSION');
  const allowed = RECORD_FIELDS[table];
  const fields = Object.fromEntries(Object.entries(data).filter(([k]) => allowed.includes(k)));
  const r = {
    ...(old || {}),
    ...fields,
    id: old?.id || uid(),
    creatorId: old?.creatorId || u.id,
    createdAt: old?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: (old?.version || 0) + 1,
  };
  if (table === 'matters' && old?.courtDsa && !Object.hasOwn(fields, 'courtDsa')) {
    // Direct edits from other clients must not inherit automatic authorship.
    if (
      Object.hasOwn(fields, 'courtLinks') &&
      JSON.stringify(old.courtLinks) !== JSON.stringify(r.courtLinks)
    )
      r.courtDsa = r.courtDsa.slice(0, 1);
    if (
      ['courtNumber', 'court', 'courtProceeding', 'judge', 'courtPanel', 'courtStage'].some(
        (k) => r[k] !== old[k],
      )
    )
      r.courtDsa = ['', ...r.courtDsa.slice(1)];
  }
  if (table === 'matters' && !old) {
    r.folders = [];
    r.number = String(++s.counters.matter).padStart(4, '0');
    r.currency ||= 'UAH';
    r.rate ??= null;
    r.quoted ??= null;
    r.agreed ??= null;
  }
  if (table === 'notes' && !old) {
    r.content ||= emptyNoteDoc();
    r.tags ||= [];
    r.visibility ||= 'private';
    r.memberIds ||= [];
    r.editorIds ||= [];
    r.attachments = [];
    r.pinnedBy = [];
  }
  if (table === 'tasks' && !old) r.status = TASK_STATES[0];
  validate(s, u, table, r, old, command);
  if (table === 'matters') {
    trackMatterStage(old, r, u.id, r.updatedAt, uid);
    trackMatterStatus(old, r, u.id, r.updatedAt, uid);
  }
  if (table === 'tasks' && old?.status !== r.status) {
    if (r.status === 'Виконано') r.completedAt = r.updatedAt;
    else delete r.completedAt;
  }
  if (old) s[table][s[table].indexOf(old)] = r;
  else s[table].push(r);
  s.lastResult = { id: r.id, table };
}
export function execute(input, actorId, command, context = {}) {
  const s = clone(input);
  const u = currentUser(s, actorId, context);
  need(u);
  delete s.lastResult;
  const { type, table, id, data = {} } = command;
  if (table && TABLE_MODULE[table]) need(canModule(u, TABLE_MODULE[table]));
  if (
    [
      'setFeeAllocation',
      'recordFeeTransfer',
      'settleFeeAllocation',
      'voidFeeTransfer',
      'removeFeeAllocation',
    ].includes(type)
  ) {
    need(canModule(u, 'bills'));
    const m = matterById(s, id);
    need(
      canFinance(s, u, m) && canWriteMatter(s, u, m),
      'Розрахунки доступні лише фінансовій команді справи.',
    );
    if (command.version === undefined || m.version !== command.version)
      fail('Розрахунки змінилися. Оновіть їх перед збереженням.', 'VERSION');
    const next = applyFinanceAction(m, type, data, s.users, u.id, { id: uid, paid: balance(s, m).paid });
    next.version = (m.version || 0) + 1;
    next.updatedAt = new Date().toISOString();
    s.matters[s.matters.indexOf(m)] = next;
    s.lastResult = { id: m.id, table: 'matters' };
  } else if (type === 'lexTheme') {
    chooseLexTheme(s, u.id, data);
    s.lastResult = { theme: data.theme };
  } else if (type === 'importContacts') {
    need(canModule(u, 'contacts') && u.role !== 'reception');
    const rows = validatedContactBatch(data.rows),
      created = [],
      skipped = [];
    for (const row of rows) {
      const existing = s.contacts.find((c) => c.visibility === 'shared' && equivalentContact(c, row));
      if (existing) {
        skipped.push(existing.id);
        continue;
      }
      saveRecord(s, u, 'contacts', null, row, command);
      created.push(s.lastResult.id);
    }
    s.lastResult = { table: 'contacts', created, skipped, total: rows.length };
  } else if (type === 'addMatterAction' || type === 'retractMatterEntry') {
    need(canModule(u, 'matters'));
    const m = matterById(s, id);
    need(m && canWriteMatter(s, u, m));
    if (command.version !== m.version)
      fail('Справа змінилася. Оновіть картку перед зміною дорожньої карти.', 'VERSION');
    const now = new Date().toISOString();
    if (type === 'addMatterAction') addMatterAction(m, data, u.id, now, uid);
    else retractMatterEntry(m, data.entryId, u.id, now);
    m.version++;
    m.updatedAt = now;
    s.lastResult = { id: m.id, table: 'matters' };
  } else if (type === 'save') {
    saveRecord(s, u, table, id, data, command);
    if (table === 'bills' && id) {
      const before = input.bills.find((b) => b.id === id),
        record = s.bills.find((b) => b.id === id),
        paired = s.bills.find((b) => b.id === record.pairedBillId);
      if (before.pairedBillId && record.kind !== before.kind)
        fail('Тип пов’язаного документа змінювати не можна.');
      const shared = [
        'matterId',
        'entityId',
        'clientId',
        'lines',
        'timeIds',
        'contract',
        'period',
        'calculationMode',
        'rate',
        'amount',
        'services',
        'distributeHours',
      ];
      const changed = shared.some((key) => JSON.stringify(before[key]) !== JSON.stringify(record[key]));
      if (paired && changed) {
        if (paired.status === 'Затверджено')
          fail('Пов’язаний документ уже затверджено. Створіть нову версію.', 'IMMUTABLE');
        saveRecord(
          s,
          u,
          'bills',
          paired.id,
          Object.fromEntries(shared.map((key) => [key, clone(record[key])])),
          {},
        );
        s.lastResult = { id: record.id, table: 'bills', paired: true, ids: [record.id, paired.id] };
      }
    }
  } else if (type === 'createBillPair') {
    if (id || data.previousId) fail('Парою можна створювати нові документи.');
    saveRecord(s, u, 'bills', null, { ...data, kind: 'invoice' }, command);
    const invoice = s.bills.find((b) => b.id === s.lastResult.id);
    saveRecord(s, u, 'bills', null, { ...data, kind: 'act' }, command);
    const act = s.bills.find((b) => b.id === s.lastResult.id),
      pairId = uid();
    Object.assign(invoice, { pairId, pairedBillId: act.id });
    Object.assign(act, { pairId, pairedBillId: invoice.id });
    s.lastResult = {
      id: invoice.id,
      actId: act.id,
      table: 'bills',
      paired: true,
      ids: [invoice.id, act.id],
    };
  } else if (type === 'pinNote') {
    const n = s.notes.find((x) => x.id === id);
    need(canNoteView(s, u, n));
    n.pinnedBy = n.pinnedBy || [];
    n.pinnedBy = n.pinnedBy.filter((x) => x !== u.id);
    if (data.pinned) n.pinnedBy.push(u.id);
    n.version++;
    s.lastResult = { id, table: 'notes' };
  } else if (type === 'noteAttachment') {
    const n = s.notes.find((x) => x.id === id);
    need(canNoteEdit(s, u, n));
    if (data.removeId) n.attachments = n.attachments.filter((x) => x.id !== data.removeId);
    else {
      const a = data.attachment;
      if (
        !a ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(a.id) ||
        typeof a.name !== 'string' ||
        a.name.length > 250 ||
        !Number.isSafeInteger(a.size) ||
        a.size < 0 ||
        a.size > 20 * 1024 * 1024
      )
        fail('Некоректне вкладення.');
      if (n.attachments.some((x) => x.id === a.id)) fail('Вкладення вже існує.');
      if (n.attachments.reduce((sum, x) => sum + x.size, 0) + a.size > 100 * 1024 * 1024)
        fail('Вкладення нотатки разом мають бути до 100 МБ.');
      if (n.attachments.length >= 30) fail('До нотатки можна додати до 30 вкладень.');
      n.attachments.push({
        id: a.id,
        name: a.name,
        size: a.size,
        mime: String(a.mime || 'application/octet-stream').slice(0, 100),
      });
    }
    n.version++;
    s.lastResult = { id, table: 'notes' };
  } else if (type === 'purgeNote') {
    const item = s.trash.find((x) => x.id === id && x.table === 'notes');
    need(item && canRemove(s, u, 'notes', item.record));
    s.trash = s.trash.filter((x) => x.id !== id);
  } else if (type === 'removeCompletedTasks') {
    need(canModule(u, 'tasks'));
    if (
      !Array.isArray(data.ids) ||
      !data.ids.length ||
      data.ids.some((id) => typeof id !== 'string') ||
      new Set(data.ids).size !== data.ids.length
    )
      fail('Оберіть виконані завдання.');
    const rows = data.ids.map((id) => s.tasks.find((t) => t.id === id));
    for (const t of rows) {
      need(t && canRemove(s, u, 'tasks', t));
      if (t.status !== 'Виконано') fail('Можна видаляти лише виконані завдання.');
    }
    const deletedAt = new Date().toISOString(),
      expires = new Date();
    expires.setMonth(expires.getMonth() + 6);
    for (const record of rows)
      s.trash.push({
        id: uid(),
        table: 'tasks',
        record: clone(record),
        deletedAt,
        expiresAt: expires.toISOString(),
      });
    s.tasks = s.tasks.filter((t) => !data.ids.includes(t.id));
    s.lastResult = { count: rows.length, table: 'tasks' };
  } else if (type === 'remove') {
    const r = s[table]?.find((x) => x.id === id);
    if (!r) fail('Запис уже видалено.');
    need(canRemove(s, u, table, r));
    if (table === 'enforcements' && command.version !== undefined && command.version !== r.version)
      fail('Провадження змінилося. Оновіть його перед видаленням.', 'VERSION');
    if (table === 'matters' && s.enforcements.some((x) => x.matterId === id))
      fail('У справі є виконавчі провадження. Закрийте справу, щоб зберегти їхню історію.');
    if (table === 'bills' && command.version !== undefined && command.version !== r.version)
      fail('Документ змінився після відкриття. Оновіть його перед видаленням.', 'VERSION');
    if (
      table === 'matters' &&
      (s.payments.some((x) => x.matterId === id) ||
        (r.feeTransfers || []).length ||
        s.bills.some((x) => x.matterId === id && x.status === 'Затверджено'))
    )
      fail('Для справи з розрахунками використайте закриття замість видалення.');
    if (table === 'payments') {
      const m = matterById(s, r.matterId),
        remaining = s.payments.filter((p) => p.id !== id && p.matterId === m.id);
      if (
        remaining.reduce(
          (sum, p) => sum + (p.kind === 'refund' ? -1 : 1) * cents(paymentCredit(p, m)),
          0,
        ) < 0
      )
        fail('Спочатку виправте пов’язані повернення. Видалення цієї оплати зробить баланс від’ємним.');
    }
    if (table === 'clients' && s.matters.some((x) => x.clientIds.includes(id)))
      fail('Клієнт має справи. Об’єднайте дубль або збережіть його картку.');
    if (table === 'users') fail('Замість видалення деактивуйте профіль.');
    if (table === 'entities' && s.bills.some((x) => x.entityId === id))
      fail('Профіль уже використано в документах. Його можна редагувати.');
    if (
      table === 'timeEntries' &&
      s.bills.some((b) => b.status === 'Затверджено' && b.timeIds?.includes(id))
    )
      fail('Запис є у затвердженому документі.');
    const records = [r];
    if (table === 'bills' && data.paired === true) {
      const paired = s.bills.find(
        (x) => x.id === r.pairedBillId && x.pairedBillId === r.id && x.pairId === r.pairId,
      );
      if (!paired) fail('Пов’язаний документ уже змінено або видалено. Оновіть список.');
      need(canRemove(s, u, 'bills', paired));
      if (data.pairedVersion !== undefined && data.pairedVersion !== paired.version)
        fail('Пов’язаний документ змінився після відкриття. Оновіть його перед видаленням.', 'VERSION');
      records.push(paired);
    }
    if (table === 'bills' && records.some((b) => b.status === 'Затверджено')) {
      if (data.confirmApproved !== true)
        fail('Затверджений документ потребує повторного підтвердження видалення.', 'CONFIRM_APPROVED');
      if (command.version === undefined || (records.length > 1 && data.pairedVersion === undefined))
        fail('Перед підтвердженням оновіть версії документів.', 'VERSION');
    }
    const expires = new Date();
    expires.setMonth(expires.getMonth() + 6);
    const deletedAt = new Date().toISOString();
    for (const record of records)
      s.trash.push({
        id: uid(),
        table,
        record: clone(record),
        deletedAt,
        expiresAt: expires.toISOString(),
      });
    s[table] = s[table].filter((x) => !records.some((r) => r.id === x.id));
    if (table === 'bills')
      s.lastResult = { table, ids: records.map((r) => r.id), count: records.length };
    // Keep child records dormant: their parent permission is false until restored.
  } else if (type === 'restore') {
    const item = s.trash.find((x) => x.id === id);
    if (!item) fail('Запис кошика не знайдено.');
    need(canRemove(s, u, item.table, item.record));
    if (new Date(item.expiresAt) < new Date()) fail('Строк відновлення цього запису минув.');
    const restored = clone(item.record);
    const approvedBill = item.table === 'bills' && restored.status === 'Затверджено';
    if (approvedBill) {
      if (
        s.bills.some(
          (b) =>
            b.id === restored.id ||
            (b.entityId === restored.entityId &&
              b.kind === restored.kind &&
              b.number === restored.number),
        )
      )
        fail('Документ із цим ідентифікатором або номером уже є. Оновіть список перед відновленням.');
      // Restore the exact approved payload. Its frozen contents and content tag
    } else {
      if (item.table === 'bills') {
        const paired = s.bills.find(
          (x) =>
            x.id === restored.pairedBillId &&
            x.pairedBillId === restored.id &&
            x.pairId === restored.pairId,
        );
        if (paired)
          for (const key of [
            'matterId',
            'entityId',
            'clientId',
            'lines',
            'timeIds',
            'contract',
            'period',
            'calculationMode',
            'rate',
            'amount',
            'services',
            'distributeHours',
          ])
            restored[key] = clone(paired[key]);
      }
      validate(s, u, item.table, restored, item.record, {
        data: restored,
        allowPossibleDuplicate: false,
        restoring: true,
      });
      restored.version = (item.record.version || 0) + 1;
    }
    s[item.table].push(restored);
    s.trash = s.trash.filter((x) => x.id !== id);
  } else if (type === 'approveBill') {
    const b = s.bills.find((x) => x.id === id);
    if (!b) fail('Документ не знайдено.');
    const m = matterById(s, b.matterId);
    need(canFinance(s, u, m) && canWriteMatter(s, u, m));
    if (b.status !== 'Чернетка') fail('Документ уже затверджено.');
    const e = s.entities.find((x) => x.id === b.entityId);
    const client = s.clients.find((x) => x.id === b.clientId);
    if (!e || !client) fail('Не знайдено виконавця або платника.');
    if (!e.taxId || !e.iban || !e.signatory)
      fail('Перед затвердженням заповніть ідентифікатор, IBAN і підписанта ФОП / АО в налаштуваннях.');
    const key = b.kind === 'invoice' ? 'invoiceNext' : 'actNext';
    const prefix = b.kind === 'invoice' ? e.invoicePrefix : e.actPrefix;
    let next = e[key] || 1;
    let candidate;
    do {
      candidate = (prefix || '') + String(next++).padStart(4, '0');
    } while (
      [...s.bills, ...s.trash.filter((t) => t.table === 'bills').map((t) => t.record)].some(
        (x) => x.entityId === e.id && x.kind === b.kind && x.number === candidate,
      )
    );
    e[key] = next;
    b.number = candidate;
    b.status = 'Затверджено';
    b.approvedAt = new Date().toISOString();
    b.version++;
    b.frozen = {
      entity: clone(e),
      client: clone(client),
      matter: { number: m.number, title: m.title },
      lines: clone(b.lines),
      contract: b.contract || m.contract,
      template: b.kind === 'invoice' ? e.invoiceTemplate : e.actTemplate,
      footer: e.footer,
      calculation: {
        mode: b.calculationMode,
        rate: b.rate,
        amount: b.amount,
        services: clone(b.services || []),
        distributeHours: b.distributeHours,
      },
    };
  } else if (type === 'requestJoin') {
    const m = matterById(s, id);
    need(isLeader(u) && canMatter(s, u, m) && !canFinance(s, u, m));
    m.joinRequests ||= [];
    if (!m.joinRequests.includes(u.id)) m.joinRequests.push(u.id);
    m.version++;
  } else if (type === 'confirmJoin' || type === 'rejectJoin') {
    const m = matterById(s, id);
    need(canFinance(s, u, m));
    if (!m.joinRequests?.includes(data.userId)) fail('Запит уже опрацьовано.');
    if (type === 'confirmJoin') {
      const target = currentUser(s, data.userId);
      need(isLeader(target));
      m.memberIds = [...new Set([...m.memberIds, data.userId])];
    }
    m.joinRequests = m.joinRequests.filter((x) => x !== data.userId);
    m.version++;
  } else if (type === 'attachFolder' || type === 'removeFolder') {
    const folderTable = table || 'matters';
    need(['clients', 'matters'].includes(folderTable));
    const r = s[folderTable].find((x) => x.id === id);
    need(
      r &&
        canModule(u, folderTable) &&
        (folderTable === 'clients' ? canClientEdit(s, u, r) : canWriteMatter(s, u, r)),
    );
    r.folders ||= [];
    if (type === 'attachFolder') {
      if (
        typeof data.path !== 'string' ||
        !/^https:\/\//i.test(data.path) ||
        data.path.includes('\0') ||
        data.path.length > 4096
      )
        fail('Вкажіть HTTPS-посилання на папку.');
      const replaceIndex = data.replaceId ? r.folders.findIndex((x) => x.id === data.replaceId) : -1;
      if (data.replaceId && replaceIndex < 0) fail('Прив’язку вже змінено. Відкрийте картку ще раз.');
      if (r.folders.some((x) => x.path === data.path && x.id !== data.replaceId))
        fail('Цю папку вже прив’язано.');
      const folder = {
        id: data.replaceId || uid(),
        path: data.path,
        name: data.path.split('/').filter(Boolean).at(-1) || 'Папка',
        device: 'HTTPS',
      };
      if (replaceIndex >= 0) r.folders[replaceIndex] = folder;
      else r.folders.push(folder);
    } else r.folders = r.folders.filter((x) => x.id !== data.folderId);
    r.version = (r.version || 0) + 1;
    r.updatedAt = new Date().toISOString();
  } else if (type === 'applyTemplate') {
    need(canModule(u, 'tasks'));
    need(canWriteMatter(s, u, matterById(s, data.matterId)));
    if (!isLeader(u))
      need(
        data.assigneeId === u.id,
        'Юрист створює завдання лише для себе. Призначати іншого виконавця може керівник.',
      );
    const priority = data.priority || TASK_PRIORITIES[0];
    if (!TASK_PRIORITIES.includes(priority)) fail('Оберіть пріоритет завдання.');
    const m = matterById(s, data.matterId);
    need(canMatter(s, u, m));
    const template = s.taskTemplates.find((x) => x.id === data.templateId);
    if (!template) fail('Шаблон не знайдено.');
    if (!canWriteMatter(s, currentUser(s, data.assigneeId), m))
      fail('Виконавець має мати доступ до справи.');
    dateValid(data.date, 'Опорна дата');
    for (const item of template.items) {
      const d = new Date(data.date + 'T12:00:00');
      d.setDate(d.getDate() + Number(item.offset));
      const due = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      s.tasks.push({
        id: uid(),
        matterId: m.id,
        title: item.title,
        assigneeId: data.assigneeId,
        due,
        status: TASK_STATES[0],
        priority,
        creatorId: u.id,
        version: 1,
      });
    }
  } else if (type === 'mergeClients') {
    need(isLeader(u));
    const source = s.clients.find((x) => x.id === data.sourceId),
      target = s.clients.find((x) => x.id === data.targetId);
    if (!source || !target || source.id === target.id) fail('Оберіть дві різні картки клієнтів.');
    for (const m of s.matters)
      if (m.clientIds.includes(source.id)) {
        m.clientIds = [...new Set(m.clientIds.map((id) => (id === source.id ? target.id : id)))];
        m.version = (m.version || 0) + 1;
        m.updatedAt = new Date().toISOString();
      }
    for (const n of s.notes)
      if (n.clientId === source.id) {
        n.clientId = target.id;
        n.version = (n.version || 0) + 1;
        n.updatedAt = new Date().toISOString();
      }
    for (const b of s.bills)
      if (b.clientId === source.id) {
        b.clientId = target.id;
        b.version = (b.version || 0) + 1;
      } // Frozen client details remain unchanged.
    const expiry = new Date();
    expiry.setMonth(expiry.getMonth() + 6);
    s.trash.push({
      id: uid(),
      table: 'clients',
      record: source,
      deletedAt: new Date().toISOString(),
      expiresAt: expiry.toISOString(),
      mergedInto: target.id,
    });
    s.clients = s.clients.filter((x) => x.id !== source.id);
  } else if (type === 'settings') {
    need(isLeader(u));
    required(data.firmName, 'Назва команди');
    const stages = Array.isArray(data.stages)
      ? data.stages.map(clean).filter(Boolean)
      : s.settings.stages;
    if (!stages.length) fail('Додайте хоча б одну стадію.');
    const areas = Array.isArray(data.areas) ? data.areas.map(clean).filter(Boolean) : s.settings.areas;
    s.settings = {
      ...s.settings,
      firmName: clean(data.firmName),
      stages: [...new Set(stages)],
      areas: [...new Set(areas)],
    };
  } else fail('Невідома дія.');
  if (table === 'users') grantLexStartCredit(s);
  recordLexOperation(input, s, u, command, RECORD_FIELDS);
  s.revision++;
  s.audit.push({
    id: uid(),
    actorId: u.id,
    type,
    table: table || '',
    recordId: id || s.lastResult?.id || '',
    at: new Date().toISOString(),
  });
  s.audit = s.audit.slice(-2000);
  return s;
}
export function validateState(s) {
  if (s?.schema === SCHEMA && s.enforcements === undefined) s.enforcements = [];
  if (s?.schema === SCHEMA && s.contacts === undefined) s.contacts = [];
  if (s?.schema === SCHEMA && s.notes === undefined) s.notes = [];
  if (
    !s ||
    s.schema !== SCHEMA ||
    !TABLES.every((t) => Array.isArray(s[t])) ||
    !Array.isArray(s.trash) ||
    !s.settings ||
    !s.counters
  )
    fail('Формат резервної копії не підтримується.');
  if (!s.workflowVersion) {
    s.settings.stages = [
      ...new Set([
        ...s.settings.stages,
        ...STAGES.filter((x) =>
          ['Подано претензію', 'Подано відзив', 'Подано відповідь на відзив'].includes(x),
        ),
      ]),
    ];
    s.workflowVersion = 1;
  }
  if (s.workflowVersion < 2) {
    s.settings.stages = [
      ...new Set([...s.settings.stages, ...STAGES.filter((x) => !PREVIOUS_STAGES.includes(x))]),
    ];
    s.workflowVersion = 2;
  }
  if (s.workflowVersion < 3) {
    s.settings.stages = [...new Set([...s.settings.stages, ...CRIMINAL_STAGES])];
    s.workflowVersion = 3;
  }
  s.operationReceipts ??= [];
  if (!Array.isArray(s.operationReceipts)) fail('Некоректний журнал операцій.');
  if (s.initialized && !s.users.some((u) => u.active && u.role === 'leader'))
    fail('Копія не містить активного керівника.');
  for (const t of TABLES) {
    if (
      s[t].some((x) => !x || typeof x.id !== 'string') ||
      new Set(s[t].map((x) => x.id)).size !== s[t].length
    )
      fail(`Некоректні ідентифікатори у ${t}.`);
  }
  for (const r of s.enforcements) validateProceeding(r);
  for (const m of s.matters) {
    validateCourtLinks(m);
    validateMatterFinance(m);
    validateRoadmap(m.roadmap, m.stage);
    validateMatterStatusHistory(m.statusHistory);
    validateMatterWorkingNotes(m.workingNotes);
  }
  return s;
}
export function parseCSV(text) {
  const source = String(text).replace(/^\uFEFF/, '');
  const delimiter = source.split(/\r?\n/)[0].includes(';') ? ';' : ',';
  const rows = [];
  let row = [],
    cell = '',
    quoted = false;
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === delimiter && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((c === '\n' || c === '\r') && !quoted) {
      if (c === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (quoted) fail('Незакрита лапка у CSV.');
  row.push(cell);
  if (row.some((x) => x.trim())) rows.push(row);
  if (rows.length < 2) fail('CSV має містити заголовок і хоча б один запис.');
  const headers = rows.shift().map(clean);
  if (new Set(headers).size !== headers.length) fail('Назви колонок CSV мають бути різними.');
  return { headers, rows: rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] || '']))) };
}
export function importRows(input, actorId, table, rows, mapping, context = {}) {
  if (!['clients', 'matters'].includes(table)) fail('Підтримується імпорт клієнтів і справ.');
  let s = clone(input);
  const failures = [];
  const results = [];
  for (let i = 0; i < rows.length; i++) {
    const data = Object.fromEntries(
      Object.entries(mapping)
        .filter(([, v]) => v)
        .map(([field, col]) => [field, clean(rows[i][col])]),
    );
    if (table === 'matters') {
      const name = data.clientName;
      delete data.clientName;
      const clients = s.clients.filter((c) => normalize(c.name) === normalize(name));
      if (clients.length !== 1) {
        failures.push({
          row: i + 2,
          message: 'Клієнта потрібно однозначно знайти за назвою. Спочатку імпортуйте клієнтів.',
        });
        continue;
      }
      Object.assign(data, {
        clientIds: [clients[0].id],
        memberIds: [actorId],
        responsibleId: actorId,
        status: STATES[0],
        stage: s.settings.stages[0],
        currency: 'UAH',
      });
    }
    try {
      s = execute(s, actorId, { type: 'save', table, data }, context);
      results.push({ row: i + 2, name: data.name || data.title });
    } catch (e) {
      failures.push({ row: i + 2, message: e.message });
    }
  }
  return { state: s, results, failures };
}
