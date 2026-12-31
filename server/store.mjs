import { initialize, validateState } from '../src/core.mjs';

export function problem(status, message, code = 'INVALID') {
  return Object.assign(new Error(message), { status, code });
}
const unprotected = {
  format: 'test-json',
  encode: async (text) => text,
  decode: async (text) => text,
};
export function selectProvider(env, provider) {
  const mode = env.CRM_STORAGE;
  if (mode === 'test-json') return unprotected;
  if (
    mode !== 'custom' ||
    !provider ||
    typeof provider.format !== 'string' ||
    provider.format === 'test-json' ||
    !/^[a-z0-9_-]{1,48}$/.test(provider.format) ||
    typeof provider.encode !== 'function' ||
    typeof provider.decode !== 'function'
  ) {
    throw problem(503, 'Перевірте CRM_STORAGE і модуль збереження.');
  }
  return provider;
}

// Both D1 and the local SQLite adapter expose prepare().bind().first()/run().
export function sqlRows(db) {
  return {
    async load() {
      return db.prepare('SELECT revision, format, body FROM workspace WHERE id=1').first();
    },
    async save(previous, format, body) {
      const stmt =
        previous === null
          ? db
              .prepare('INSERT OR IGNORE INTO workspace(id, revision, format, body) VALUES(1, 1, ?, ?)')
              .bind(format, body)
          : db
              .prepare(
                'UPDATE workspace SET revision=revision+1, body=? WHERE id=1 AND revision=? AND format=?',
              )
              .bind(body, previous, format);
      const result = await stmt.run();
      return result.meta.changes === 1;
    },
  };
}
export function memoryRows() {
  let row = null;
  return {
    async load() {
      return row;
    },
    async save(previous, format, body) {
      if ((row?.revision ?? null) !== previous) return false;
      row = { revision: (previous ?? 0) + 1, format, body };
      return true;
    },
  };
}
export function workspace(rows, provider, localDemo = false) {
  const storageLabel = localDemo
    ? 'Демо · дані зникнуть після зупинки сервера'
    : provider.format === 'test-json'
      ? 'Тестова база · дані без шифрування'
      : 'Підключено власний модуль збереження';
  async function write(state, previous) {
    validateState(state);
    const revision = (previous ?? 0) + 1;
    const raw = JSON.stringify(state);
    const body = await provider.encode(raw, { revision });
    if (typeof body !== 'string' || !body.length || (provider.format !== 'test-json' && body === raw))
      throw problem(503, 'Модуль збереження не повернув допустимий результат.');
    if (new TextEncoder().encode(body).byteLength > 1900000)
      throw problem(413, 'Перевищено розмір робочого простору. Зменште вкладення або розширте сховище.');
    if (typeof provider.decode !== 'function' || (await provider.decode(body, { revision })) !== raw)
      throw problem(503, 'Модуль не зміг відновити дані перед записом.');
    return rows.save(previous, provider.format, body);
  }
  async function read() {
    let row = await rows.load();
    if (!row) {
      const fresh = initialize();
      if (await write(fresh, null)) return { state: fresh, revision: 1 };
      row = await rows.load();
    }
    if (!row || row.format !== provider.format)
      throw problem(503, 'Формат бази відрізняється. Перевірте модуль збереження.');
    const text = await provider.decode(row.body, { revision: row.revision });
    return { state: validateState(JSON.parse(text)), revision: row.revision };
  }
  return { read, write, storageLabel, localDemo };
}
