import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sqliteRows } from '../server/node.mjs';
import { memoryRows, workspace, selectProvider } from '../server/store.mjs';
import { operate } from '../server/service.mjs';
import { accounts, route } from '../server/http.mjs';
import worker from '../server/worker.mjs';
import { initialize } from '../src/core.mjs';

const testProvider = selectProvider({ CRM_STORAGE: 'test-json' });
function makeStore() {
  return workspace(memoryRows(), testProvider, true);
}
const act = (store, method, payload, revision, actor = 'owner') =>
  operate(store, actor, { method, payload, revision });
const save = (table, data) => ({ type: 'save', table, data });
const contact = save('clients', { name: 'Клієнт 01', email: 'test@example.invalid', kind: 'person' });

test('Перший запуск не містить клієнтів, справ, записів команди чи платіжних реквізитів', async () => {
  const { snapshot: s } = await act(makeStore(), 'boot');
  assert.deepEqual(
    s.users.map((x) => x.id),
    ['owner'],
  );
  for (const t of [
    'matters',
    'tasks',
    'clients',
    'bills',
    'hearings',
    'notes',
    'contacts',
    'meetings',
    'enforcements',
  ])
    assert.equal(s[t].length, 0);
  assert.equal(s.entities[0].iban, '');
  assert.equal(initialize().demo, false);
});
test('Після перезапуску SQLite зберігає клієнта й відхиляє застарілий запис', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'crm-sql-test-'));
  const path = join(directory, 'test.sqlite');
  let rows = await sqliteRows(path);
  t.after(async () => {
    rows.close();
    await rm(directory, { recursive: true, force: true });
  });
  let store = workspace(rows, testProvider);
  const { revision } = await act(store, 'boot');
  const first = await act(store, 'command', contact, revision);
  rows.close();
  rows = await sqliteRows(path);
  store = workspace(rows, testProvider);
  const after = await act(store, 'boot');
  assert.equal(after.snapshot.clients[0].id, first.result.id);
  await assert.rejects(
    act(store, 'command', save('clients', { name: 'Інший', email: 'two@example.invalid' }), revision),
    { status: 409 },
  );
  assert.equal((await act(store, 'boot')).snapshot.clients.length, 1);
});
test('Два одночасні записи не перезаписують один одного', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const results = await Promise.allSettled(
    [contact, save('clients', { email: 'other@example.invalid', name: 'Запис 02' })].map((p) =>
      act(store, 'command', p, revision),
    ),
  );
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1);
  assert.equal(results.find((r) => r.status === 'rejected').reason.status, 409);
});
test('Порожня або помилкова конфігурація зупиняє запуск сховища', async () => {
  for (const mode of [undefined, 'custom', 'mistake', 'memory'])
    assert.throws(() => selectProvider({ CRM_STORAGE: mode }), { status: 503 });
  const provider = { format: 'mock', encode: async (text) => text, decode: async (text) => text };
  const rows = memoryRows();
  await assert.rejects(workspace(rows, provider).read(), { status: 503 });
  assert.equal(await rows.load(), null);
});
test('Контракт підключення модуля не залежить від алгоритму', async () => {
  const rows = memoryRows();
  // A test double stores values in memory and returns references only.
  const records = new Map();
  const mock = {
    format: 'mock',
    async encode(text, { revision }) {
      const id = String(revision);
      records.set(id, text);
      return id;
    },
    async decode(id) {
      return records.get(id);
    },
  };
  const custom = workspace(rows, selectProvider({ CRM_STORAGE: 'custom' }, mock));
  const { revision } = await act(custom, 'boot');
  await act(custom, 'command', contact, revision);
  assert.equal((await rows.load()).body, '2');
  assert.equal((await act(custom, 'boot')).snapshot.clients.length, 1);
  await assert.rejects(workspace(rows, testProvider).read(), { status: 503 });
  mock.decode = async () => '{';
  await assert.rejects(custom.read());
  assert.equal((await rows.load()).revision, 2);
});
test('Перевірка декодування запобігає запису пошкодженої версії', async () => {
  const rows = memoryRows();
  const provider = { format: 'mock', encode: async () => 'opaque', decode: async () => 'other' };
  await assert.rejects(workspace(rows, provider).read(), { status: 503 });
  assert.equal(await rows.load(), null);
});
test('Окремі ключі профілів та доступи рецепції', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const user = await act(
    store,
    'command',
    save('users', { name: 'Рецепція', role: 'reception', active: true }),
    revision,
  );
  const other = user.result.id;
  const updated = await act(store, 'command', contact, user.revision);
  const seen = await act(store, 'boot', null, null, other);
  assert.equal(seen.snapshot.clients.length, 0);
  await assert.rejects(act(store, 'command', contact, updated.revision, other), { status: 403 });
  await assert.rejects(act(store, 'boot', null, null, 'unknown'), { status: 403 });
  const key = randomBytes(32).toString('base64url');
  assert.throws(() => accounts(JSON.stringify({ owner: key, [other]: key })));
  assert.throws(() => accounts('{"owner":"short"}'));
  const authenticate = accounts(
    JSON.stringify({ owner: randomBytes(32).toString('base64url'), [other]: key }),
  );
  const req = (extra, body) =>
    new Request('https://example.invalid/api', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...extra },
      body: JSON.stringify(body),
    });
  const auth = { authorization: 'Bearer ' + key };
  const call = (headers, body = { method: 'boot', actor: 'owner' }) =>
    route(req(headers, body), { authenticate, store });
  assert.equal((await call({})).status, 401);
  assert.equal((await call({ ...auth, origin: 'https://other.invalid' })).status, 403);
  assert.equal((await call(auth, { method: 'unknown' })).status, 400);
  assert.equal((await (await call(auth)).json()).snapshot.actor.id, other);
  assert.equal((await worker.fetch(req(auth, {}), {})).status, 503);
});
test('Пробний імпорт CSV не змінює базу', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const payload = {
    table: 'clients',
    mapping: { name: 'client', email: 'email' },
    rows: [{ client: 'Клієнт 01', email: 'test@example.invalid' }],
  };
  const preview = await act(store, 'importRows', { ...payload, dryRun: true }, revision);
  assert.equal(preview.results.length, 1);
  assert.equal((await act(store, 'boot')).snapshot.clients.length, 0);
  assert.equal((await act(store, 'importRows', payload, revision)).snapshot.clients.length, 1);
});
test('Особисте посилання, зміна налаштувань та вкладення нотатки', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const links = await act(
    store,
    'savePersonalLink',
    { url: 'https://example.invalid', label: 'Сайт' },
    revision,
  );
  const settings = await act(
    store,
    'command',
    { type: 'settings', data: { firmName: 'Практика' } },
    links.revision,
  );
  assert.equal(settings.snapshot.settings.firmName, 'Практика');
  assert.equal(settings.snapshot.personalLinks.length, 1);
  const note = await act(store, 'command', save('notes', { title: 'Нотатка 01' }), settings.revision);
  const id = note.result.id,
    dataURL = 'data:text/plain;base64,SGk=';
  const withFile = await act(store, 'attachNoteFile', { id, dataURL, name: 'test.txt' }, note.revision);
  const fileId = withFile.snapshot.notes[0].attachments[0].id;
  assert.equal((await act(store, 'readNoteFile', { fileId, id })).dataURL, dataURL);
  await assert.rejects(act(store, 'readNoteFile', { fileId, id: 'unrelated' }), { status: 404 });
  await act(
    store,
    'command',
    { type: 'noteAttachment', id, data: { removeId: fileId } },
    withFile.revision,
  );
  assert.deepEqual((await store.read()).state.files, {});
});

test('Власник змінює ім’я та зберігає роль керівника', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const updated = await act(
    store,
    'command',
    { type: 'save', id: 'owner', table: 'users', data: { name: 'Керівник 01', initials: 'К1' } },
    revision,
  );
  assert.equal(updated.snapshot.actor.name, 'Керівник 01');
  assert.equal(updated.snapshot.actor.role, 'leader');
  await assert.rejects(
    act(
      store,
      'command',
      { type: 'save', id: 'owner', table: 'users', data: { role: 'lawyer' } },
      updated.revision,
    ),
    { status: 403 },
  );
});
test('Зміна без результату не повертає ідентифікатор попередньої операції', async () => {
  const store = makeStore();
  const { revision } = await act(store, 'boot');
  const created = await act(store, 'command', contact, revision);
  const next = await act(
    store,
    'command',
    { type: 'settings', data: { firmName: 'Практика' } },
    created.revision,
  );
  assert.equal(next.result, undefined);
});
test('Невідповідний формат бази не призводить до її скидання', async () => {
  const rows = memoryRows();
  await rows.save(null, 'unknown', 'opaque');
  await assert.rejects(workspace(rows, testProvider).read(), { status: 503 });
  assert.equal((await rows.load()).body, 'opaque');
});
