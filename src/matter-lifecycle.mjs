const states = ['Відкрита', 'Призупинена', 'Закрита'];
const stamp = (v) =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
export function validateMatterStatusHistory(events) {
  if (events === undefined) return;
  if (!Array.isArray(events) || events.length > 2000) throw Error('Некоректна історія станів справи.');
  const ids = new Set();
  for (const e of events) {
    if (
      !e ||
      typeof e.id !== 'string' ||
      e.id.length > 150 ||
      ids.has(e.id) ||
      !states.includes(e.to) ||
      (e.from !== null && !states.includes(e.from)) ||
      (e.recordedAt !== null && !stamp(e.recordedAt)) ||
      !['initial', 'change', 'legacy-observed'].includes(e.source) ||
      (e.actorId !== null && typeof e.actorId !== 'string')
    )
      throw Error('Некоректна відмітка стану справи.');
    ids.add(e.id);
  }
}
export function trackMatterStatus(old, record, actorId, at, uid) {
  if (old?.status === record.status) return;
  const history = structuredClone(old?.statusHistory || []);
  history.push({
    id: uid(),
    from: old?.status || null,
    to: record.status,
    recordedAt: at,
    actorId,
    source: old ? 'change' : 'initial',
  });
  validateMatterStatusHistory(history);
  record.statusHistory = history;
}
export function preserveMatterStatusHistory(old, record) {
  if (!old) return;
  if (record.statusHistory === undefined && old.statusHistory)
    record.statusHistory = structuredClone(old.statusHistory);
  if (old.status !== record.status) {
    const events = record.statusHistory || [],
      last = events.at(-1);
    if (last?.to !== record.status || last?.recordedAt !== record.updatedAt)
      record.statusHistory = [
        ...events,
        {
          id: `observed-${record.id}-${record.version || 0}`,
          from: old.status,
          to: record.status,
          recordedAt: stamp(record.updatedAt) ? record.updatedAt : null,
          actorId: null,
          source: 'legacy-observed',
        },
      ];
  }
  validateMatterStatusHistory(record.statusHistory);
}
