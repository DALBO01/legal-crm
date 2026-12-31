// A case timeline records selected stages and explicitly recorded work/events.
// Selecting a stage never implies completion of earlier stages or other work.
const dateValid = (x) =>
  typeof x === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/u.test(x) &&
  Number.isFinite(Date.parse(x)) &&
  new Date(x).toISOString().slice(0, 10) === x;
const stampValid = (x) =>
  typeof x === 'string' && Number.isFinite(Date.parse(x)) && /^\d{4}-\d{2}-\d{2}T/u.test(x);
const fail = (message) => {
  throw Object.assign(new Error(message), { code: 'INVALID_ROADMAP' });
};
export const isCriminalMatter = (m) => /криміналь/iu.test(m?.area || '');
export const ROADMAP_ACTIONS = [
  'Подано позов',
  'Подано відзив',
  'Подано відповідь на відзив',
  'Подано заперечення',
  'Подано клопотання',
  'Подано докази',
  'Отримано ухвалу',
  'Участь у судовому засіданні',
  'Ознайомлення з матеріалами справи',
  'Подано апеляційну скаргу',
  'Подано касаційну скаргу',
];
export const CRIMINAL_ACTIONS = [
  'Подано заяву про кримінальне правопорушення',
  'Подано клопотання',
  'Подано скаргу на дії або бездіяльність',
  'Подано заперечення',
  'Подано докази',
  'Участь у допиті',
  'Участь у слідчій дії',
  'Участь у судовому засіданні',
  'Ознайомлення з матеріалами провадження',
  'Отримано повідомлення про підозру',
  'Отримано ухвалу',
  'Отримано вирок',
  'Подано апеляційну скаргу',
  'Подано касаційну скаргу',
];
export function actionSuggestions(m) {
  return isCriminalMatter(m)
    ? CRIMINAL_ACTIONS
    : m?.area === 'Консультація'
      ? [
          'Проведено консультацію',
          'Проаналізовано документи',
          'Підготовлено правовий висновок',
          'Надано рекомендації',
        ]
      : ROADMAP_ACTIONS;
}
export function roadmapEntries(m) {
  if (Array.isArray(m?.roadmap) && m.roadmap.length) return m.roadmap;
  return m?.stage
    ? [
        {
          id: 'legacy-baseline',
          type: 'stage',
          title: m.stage,
          occurredOn: null,
          recordedAt: null,
          actorId: null,
          baseline: true,
        },
      ]
    : [];
}
export function validateRoadmap(entries, stage) {
  if (entries === undefined) return true;
  if (!Array.isArray(entries) || entries.length > 2000) fail('Перевірте записи дорожньої карти.');
  const ids = new Set();
  for (const entry of entries) {
    if (
      !entry ||
      typeof entry.id !== 'string' ||
      !entry.id ||
      entry.id.length > 100 ||
      ids.has(entry.id) ||
      !['stage', 'action'].includes(entry.type) ||
      typeof entry.title !== 'string' ||
      !entry.title.trim() ||
      entry.title.length > 1000
    )
      fail('Некоректний запис дорожньої карти.');
    ids.add(entry.id);
    if (entry.occurredOn != null && !dateValid(entry.occurredOn)) fail('Перевірте дату дії.');
    if (
      (entry.recordedAt != null && !stampValid(entry.recordedAt)) ||
      (entry.recordedAt == null && !entry.baseline)
    )
      fail('Перевірте час внесення відмітки.');
    if (entry.actorId != null && (typeof entry.actorId !== 'string' || entry.actorId.length > 100))
      fail('Перевірте автора відмітки.');
    if (entry.note !== undefined && (typeof entry.note !== 'string' || entry.note.length > 2000))
      fail('Коментар до дії має містити до 2000 символів.');
    if (
      entry.voidedAt !== undefined &&
      (!stampValid(entry.voidedAt) || typeof entry.voidedBy !== 'string')
    )
      fail('Некоректне виправлення відмітки.');
  }
  const latest = entries.filter((e) => e.type === 'stage' && !e.voidedAt).at(-1);
  if (latest && latest.title !== stage) fail('Поточна стадія не збігається з дорожньою картою.');
  return true;
}
export function trackMatterStage(old, record, actorId, now, uid) {
  if (old && old.stage === record.stage) return;
  const entries = old ? structuredClone(roadmapEntries(old)) : [];
  if (entries.some((e) => e.id === 'legacy-baseline'))
    entries.find((e) => e.id === 'legacy-baseline').id = uid();
  if (record.stage)
    entries.push({
      id: uid(),
      type: 'stage',
      title: record.stage,
      occurredOn: null,
      recordedAt: now,
      actorId,
    });
  validateRoadmap(entries, record.stage);
  record.roadmap = entries;
}
export function addMatterAction(m, data, actorId, now, uid) {
  const title = String(data.title || '').trim(),
    note = String(data.note || '').trim(),
    occurredOn = data.occurredOn;
  if (!title || title.length > 240) fail('Вкажіть дію — до 240 символів.');
  if (!dateValid(occurredOn)) fail('Перевірте дату дії.');
  if (note.length > 2000) fail('Коментар до дії має містити до 2000 символів.');
  const entries = structuredClone(roadmapEntries(m));
  if (entries.some((e) => e.id === 'legacy-baseline'))
    entries.find((e) => e.id === 'legacy-baseline').id = uid();
  if (data.replacesId) {
    const before = entries.find((e) => e.id === data.replacesId);
    if (!before || before.type !== 'action' || before.voidedAt)
      fail('Ця дія вже змінена. Оновіть картку.');
    before.voidedAt = now;
    before.voidedBy = actorId;
    before.correction = 'amended';
  }
  entries.push({
    id: uid(),
    type: 'action',
    title,
    occurredOn,
    recordedAt: now,
    actorId,
    ...(note ? { note } : {}),
    ...(data.replacesId ? { replacesId: data.replacesId } : {}),
  });
  validateRoadmap(entries, m.stage);
  m.roadmap = entries;
}
export function retractMatterEntry(m, entryId, actorId, now) {
  const entries = structuredClone(roadmapEntries(m)),
    entry = entries.find((e) => e.id === entryId);
  if (!entry || entry.voidedAt) fail('Цю відмітку вже виправлено або її не можна скасувати.');
  const stages = entries.filter((e) => e.type === 'stage' && !e.voidedAt),
    latest = stages.at(-1);
  if (entry.type === 'stage' && stages.length === 1)
    fail('Оберіть правильну стадію замість початкової.');
  entry.voidedAt = now;
  entry.voidedBy = actorId;
  entry.correction = 'retracted';
  if (entry.type === 'stage' && latest?.id === entry.id)
    m.stage = entries.filter((e) => e.type === 'stage' && !e.voidedAt).at(-1).title;
  validateRoadmap(entries, m.stage);
  m.roadmap = entries;
}
// Older clients do not know this field. Preserve the known trail and record an
// observed stage change without inventing who performed or when the legal act occurred.
export function preserveLegacyRoadmap(old, record) {
  if (record.roadmap !== undefined || !old?.roadmap) return;
  record.roadmap = structuredClone(old.roadmap);
  if (record.stage && record.stage !== old.stage) {
    const at = stampValid(record.updatedAt) ? record.updatedAt : null;
    record.roadmap.push({
      id: `import-${record.id}-${record.version || 0}`,
      type: 'stage',
      title: record.stage,
      occurredOn: null,
      recordedAt: at,
      actorId: null,
      ...(!at ? { baseline: true } : {}),
    });
  }
  validateRoadmap(record.roadmap, record.stage);
}
