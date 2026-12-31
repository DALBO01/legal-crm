import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { Readable } from 'node:stream';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { accounts, route } from './http.mjs';
import { memoryRows, sqlRows, selectProvider, workspace } from './store.mjs';

const base = fileURLToPath(new URL('../', import.meta.url));
const types = {
  '/': 'text/html; charset=utf-8',
  '/screen.css': 'text/css',
  '/app.mjs': 'text/javascript',
  '/logo.svg': 'image/svg+xml',
  '/notices.txt': 'text/plain; charset=utf-8',
};
async function asset(request) {
  const path = new URL(request.url).pathname;
  if (!Object.hasOwn(types, path)) return new Response(null, { status: 404 });
  const data = await readFile(resolve(base, 'dist', path === '/' ? 'index.html' : path.slice(1)));
  return new Response(request.method === 'HEAD' ? null : data, {
    headers: { 'content-type': types[path] },
  });
}
export async function sqliteRows(file) {
  const { DatabaseSync } = await import('node:sqlite');
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  return {
    ...sqlRows({
      prepare(sql) {
        const stmt = db.prepare(sql);
        return {
          first: () => stmt.get(),
          bind: (...args) => ({ run: () => ({ meta: stmt.run(...args) }) }),
        };
      },
    }),
    close: () => db.close(),
  };
}

export async function start(env = process.env, port = Number(env.PORT || 4173)) {
  const demo = env.CRM_STORAGE === 'memory' || env.CRM_STORAGE === undefined;
  const host = '127.0.0.1';
  if (demo && (env.CRM_ACCESS || env.CRM_DATABASE || env.CRM_ORIGIN || env.CRM_PROVIDER))
    throw Error('Перед підключенням задайте CRM_STORAGE.');
  if (
    env.CRM_ORIGIN &&
    (!env.CRM_ORIGIN.startsWith('https://') || new URL(env.CRM_ORIGIN).origin !== env.CRM_ORIGIN)
  )
    throw Error('CRM_ORIGIN має бути HTTPS-адресою без шляху.');
  const authenticate = demo ? () => 'owner' : accounts(env.CRM_ACCESS);
  const custom =
    env.CRM_STORAGE === 'custom' && env.CRM_PROVIDER
      ? await (await import(pathToFileURL(resolve(env.CRM_PROVIDER)))).default(env)
      : undefined;
  const provider = selectProvider(demo ? { CRM_STORAGE: 'test-json' } : env, custom);
  const rows = demo
    ? memoryRows()
    : await sqliteRows(resolve(env.CRM_DATABASE || 'data/workspace.sqlite'));
  const store = workspace(rows, provider, demo);
  const server = createServer(async (req, res) => {
    try {
      const local = '127.0.0.1:' + server.address().port;
      if (
        req.headers.host !== local &&
        (!env.CRM_ORIGIN || req.headers.host !== new URL(env.CRM_ORIGIN).host)
      ) {
        res.writeHead(403).end();
        return;
      }
      const origin = env.CRM_ORIGIN || 'http://' + local;
      if (!req.url.startsWith('/') || req.url.startsWith('//')) {
        res.writeHead(400).end();
        return;
      }
      const input = new Request(origin + req.url, {
        method: req.method,
        headers: req.headers,
        ...(!['GET', 'HEAD'].includes(req.method) ? { body: Readable.toWeb(req), duplex: 'half' } : {}),
      });
      const output = await route(input, { store, authenticate, asset, origin });
      res.writeHead(output.status, Object.fromEntries(output.headers));
      res.end(Buffer.from(await output.arrayBuffer()));
    } catch {
      res.writeHead(500).end();
    }
  });
  server.on('close', () => rows.close?.());
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, host, ok);
  });
  return { server, url: 'http://' + host + ':' + server.address().port };
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!existsSync(resolve(base, 'dist/index.html'))) throw Error('Виконайте npm run build.');
  const { url } = await start();
  console.log('CRM · ' + url);
}
