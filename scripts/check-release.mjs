import { readFileSync, readdirSync, lstatSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = (path) => readFileSync(path, 'utf8');
const allowed = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'Apache-2.0']);
const packages = Object.entries(JSON.parse(read('package-lock.json')).packages).filter(([key]) => key);
for (const [key, item] of packages) {
  assert.ok(allowed.has(item.license), 'Перевірте ліцензію ' + key);
  assert.ok(
    item.resolved?.startsWith('https://registry.npmjs.org/') && item.integrity,
    'Перевірте джерело ' + key,
  );
}
const expected = [
  'LICENSE',
  'NOTICE',
  'README.md',
  'START.md',
  'DEVELOPER.md',
  'CHATGPT.md',
  'AGENTS.md',
  'CLAUDE.md',
  'CODEX.md',
  'THIRD_PARTY.md',
  '.env.example',
  'wrangler.example.jsonc',
  '.gitignore',
  'package.json',
  'package-lock.json',
];
const inGit = existsSync('.git');
const files = inGit
  ? execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
      encoding: 'utf8',
    })
      .split('\0')
      .filter(Boolean)
  : [
      ...expected,
      ...['src', 'renderer', 'server', 'desktop', 'scripts', 'tests'].flatMap((dir) =>
        readdirSync(dir)
          .filter((name) => !name.endsWith('.local.mjs'))
          .map((name) => dir + '/' + name),
      ),
    ];
for (const path of expected) assert.ok(files.includes(path) && existsSync(path), 'Бракує ' + path);
for (const path of files) {
  assert.ok(
    expected.includes(path) ||
      /^(?:server|renderer|src|desktop|tests|scripts)\/[\w-]+(?:\.test)?\.(?:mjs|cjs|css|html|sql|svg)$/.test(
        path,
      ),
    'Перевірте файл ' + path,
  );
  assert.ok(lstatSync(path).isFile() && lstatSync(path).size < 1000000, 'Недопустимий файл ' + path);
  const data = read(path);
  assert.ok(
    !data.includes('\0') &&
      !/-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----|(?:github_pat_|gh[pousr]_)[a-zA-Z0-9_]{20,}|(?:^|\n)CRM_ACCESS=\{.*[-_a-zA-Z0-9]{43,}|\/Users\/[^/\s]+\/|\.workers\.dev\b/i.test(
        data,
      ),
    'Перевірте приватні значення в ' + path,
  );
  if (path.endsWith('.md'))
    for (const [, link] of data.matchAll(/\]\(([^)]+)\)/g)) {
      if (link.startsWith('https://') || link.startsWith('#')) continue;
      const target = relative('.', resolve(link.split('#')[0]));
      assert.ok(files.includes(target), 'Відсутнє посилання ' + target);
    }
}
if (inGit) {
  for (const name of [
    '.env',
    '.dev.vars',
    'data/test.sqlite',
    'private/provider.mjs',
    'wrangler.jsonc',
    'dist/app.mjs',
  ]) {
    execFileSync('git', ['check-ignore', '-q', name]);
  }
}
assert.equal(JSON.parse(read('package.json')).license, 'Apache-2.0');
assert.equal(JSON.parse(read('package-lock.json')).packages[''].license, 'Apache-2.0');
const license = read('LICENSE').trimEnd();
const notice = read('NOTICE').trimEnd();
assert.match(license, /Apache License\s+Version 2\.0, January 2004/);
assert.ok(license.includes('END OF TERMS AND CONDITIONS'));
assert.ok(notice.includes('This product includes software from the Legal CRM project'));
assert.ok(read('dist/notices.txt').startsWith([notice, license, ''].join('\n\n')));
assert.deepEqual(
  readdirSync('dist')
    .filter((x) => x !== '.DS_Store')
    .sort(),
  ['app.mjs', 'index.html', 'logo.svg', 'notices.txt', 'screen.css'],
);
console.log(
  'Перевірено файлів — ' + files.length + '. Залежностей у lock-файлі — ' + packages.length + '.',
);
