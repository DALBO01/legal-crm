import { chromium } from 'playwright-core';
import { strict as assert } from 'node:assert';
import { start } from '../server/node.mjs';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const key = randomBytes(32).toString('base64url');
const dir = await mkdtemp(join(tmpdir(), 'legal-crm-test-'));
const { url, server } = await start(
  {
    CRM_ACCESS: JSON.stringify({ owner: key }),
    CRM_DATABASE: join(dir, 'test.sqlite'),
    CRM_STORAGE: 'test-json',
  },
  0,
);
let browser, page;
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  page = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  page.setDefaultTimeout(3600);
  const errors = [];
  page.on('pageerror', (err) => {
    errors.push(err.message);
    console.error(err.stack);
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && res.status() !== 401) console.error(res.url(), res.status());
  });
  await page.route('**/*', (route) =>
    route
      .request()
      .url()
      .startsWith(url + '/')
      ? route.continue()
      : route.abort(),
  );
  const click = async (selector) => page.locator(selector).first().click();
  const fill = (selector, value) => page.locator(selector).fill(value);
  const act = (name) => click('button[data-action="' + name + '"]:visible');
  const nav = async (name) => {
    await click('nav [data-route="' + name + '"]');
    await page.locator('nav [data-route="' + name + '"].active').waitFor();
  };
  const save = async () => {
    await click('button[form="record-form"]');
    await page.locator('#record-form').waitFor({ state: 'detached' });
  };
  const enter = async () => {
    await fill('#access-form input', key);
    await click('#access-form button');
    await page.locator('.workspace').waitFor();
  };
  await page.goto(url);
  await enter();
  for (const name of [
    'dashboard',
    'clients',
    'matters',
    'pulse',
    'hearings',
    'meetings',
    'tasks',
    'bills',
    'contacts',
    'notes',
    'enforcements',
    'market',
    'settings',
  ]) {
    await nav(name);
    assert.ok((await page.locator('.workspace').innerText()).trim(), name);
  }
  console.log('Розділи CRM відкриваються');
  for (const button of await page.locator('[data-action="settings-tab"]').all()) {
    await button.click();
    assert.ok((await page.locator('.settings-content').innerText()).trim());
  }
  await click('[data-action="settings-tab"][data-value="users"]');
  await click('.team-person [data-action="edit"]');
  await fill('#field-name', 'Керівник 01');
  await save();
  await page.getByText('Керівник 01', { exact: true }).first().waitFor();
  await act('new-user');
  await fill('#field-name', 'Юрист 02');
  await save();
  await page.locator('.team-person code').nth(1).waitFor();
  await click('[data-action="settings-tab"][data-value="stages"]');
  await fill('[name=firmName]', 'Практика 01');
  await click('#settings-form button');
  await page.getByText('Практика 01', { exact: true }).first().waitFor();
  await nav('clients');
  await act('new-client');
  await fill('#field-name', 'Клієнт 01');
  await fill('#field-email', 'test@example.invalid');
  await act('pick-contract');
  await click('.link-dialog button[type=button]');
  await act('pick-contract');
  await fill('.link-dialog input', 'https://example.invalid/contract');
  await click('.link-dialog button[type=submit]');
  await page.locator('.link-dialog').waitFor({ state: 'detached' });
  assert.equal(
    await page.locator('#field-frameworkContractPath').inputValue(),
    'https://example.invalid/contract',
  );
  await save();
  await nav('matters');
  await act('new-matter');
  await fill('#field-title', 'Справа 01');
  await fill('#client-search', 'Клієнт');
  await click('#client-options button');
  await save();
  await nav('tasks');
  await act('new-task');
  await fill('#field-title', 'Завдання 01');
  await fill('#field-due', '2030-03-21');
  await save();
  await fill('#global-search', 'Справа 01');
  await click('#search-results button');
  await page.getByText('Справа 01', { exact: true }).first().waitFor();
  await act('report');
  await act('report-preview');
  await page.locator('#report-preview iframe').waitFor();
  const download = page.waitForEvent('download');
  await act('report-generate');
  const file = await download;
  assert.match(await readFile(await file.path(), 'utf8'), /Справа 01/);
  await act('print-report');
  await page.locator('.print-frame').waitFor({ state: 'attached' });
  await act('close-modal');
  console.log('Клієнт, справа, завдання, пошук і звіт');
  await nav('notes');
  await click('[data-note-action="new"]');
  await fill('#note-title', 'Нотатка 01');
  await fill('.ProseMirror', 'Тестовий текст');
  await nav('clients');
  await page.reload();
  await enter();
  await nav('notes');
  await page.getByText('Нотатка 01', { exact: true }).first().waitFor();
  await act('profiles');
  await act('sign-out');
  await page.locator('#access-form').waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await fill('#access-form input', key);
  await click('#access-form button');
  await page.locator('.schedule').waitFor();
  const mobile = (name) => click('[data-schedule="' + name + '"]');
  const size = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  assert.ok(await size(), 'Мобільний розклад не виходить за межі екрана');
  await fill('#schedule-date', '2031-04-10');
  assert.equal(await page.locator('#schedule-date').inputValue(), '2031-04-10');
  await page.setViewportSize({ width: 320, height: 700 });
  assert.ok(await size());
  assert.equal(
    await page
      .locator('.date-nav')
      .evaluate((el) => el.firstElementChild.offsetTop === el.lastElementChild.offsetTop),
    true,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  for (const name of [
    'next',
    'prev',
    'today',
    'refresh',
    'hearings',
    'meetings',
    'tasks',
    'all',
    'add-meeting',
    'cancel',
    'add-meeting',
  ])
    await mobile(name);
  await fill('#schedule-form [name=title]', 'Зустріч 01');
  await click('#schedule-form .save');
  await page.getByText('Зустріч 01', { exact: true }).waitFor();
  await mobile('add-hearing');
  await fill('#schedule-form [name=time]', '12:15');
  await fill('#schedule-form [name=court]', 'Суд 01');
  await click('#schedule-form .save');
  await page.getByText('Суд 01', { exact: true }).waitFor();
  await mobile('refresh');
  await page.getByText('Суд 01', { exact: true }).waitFor();
  assert.ok(await size());
  await mobile('exit');
  await page.locator('#access-form').waitFor();
  console.log('Мобільний розклад, зустріч і засідання');
  assert.deepEqual(errors, []);
  console.log('Нотатка збереглася після повторного входу. Вихід виконано.');
} catch (e) {
  if (page) console.error((await page.locator('body').innerText()).slice(-500));
  throw e;
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
  await rm(dir, { recursive: true, force: true });
}
