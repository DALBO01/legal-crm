import { build } from 'esbuild';
import { mkdir, readFile, writeFile, copyFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
await mkdir('dist', { recursive: true });
const result = await build({
  entryPoints: { app: 'renderer/app.mjs', screen: 'renderer/screen.css' },
  bundle: true,
  metafile: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  outdir: 'dist',
  outExtension: { '.js': '.mjs' },
  legalComments: 'eof',
});
for (const file of ['index.html', 'logo.svg']) await copyFile('renderer/' + file, 'dist/' + file);
const packages = new Set();
for (const file of Object.keys(result.metafile.inputs)) {
  const match = file.match(/^(.*?node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if (match) packages.add(match[1]);
}
const notices = [
  (await readFile('NOTICE', 'utf8')).trimEnd(),
  (await readFile('LICENSE', 'utf8')).trimEnd(),
  'Ліцензії сторонніх компонентів',
];
for (const dir of [...packages].sort()) {
  const { name, version, license } = JSON.parse(await readFile(join(dir, 'package.json')));
  const file = (await readdir(dir)).find((x) => /^licen[cs]e(?:\.md|\.txt)?$/i.test(x));
  if (!file || !['MIT', 'ISC', 'BSD-2-Clause', 'Apache-2.0'].includes(license))
    throw Error('Перевірте ліцензію ' + name);
  notices.push(
    [name + ' ' + version + ' · ' + license, await readFile(join(dir, file), 'utf8')].join('\n'),
  );
}
await writeFile('dist/notices.txt', notices.join('\n\n'));
console.log('Готово. Перевірено ліцензії пакетів браузерної збірки — ' + packages.size);
