import { writeFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';

const key = randomBytes(32).toString('base64url');
try {
  await writeFile(
    new URL('../.env', import.meta.url),
    'CRM_STORAGE=test-json\nCRM_DATABASE=./data/workspace.sqlite\nCRM_ACCESS=' +
      JSON.stringify({ owner: key }) +
      '\nPORT=4173\n',
    { flag: 'wx', mode: 0o600 },
  );
  console.log(
    'Створено .env для тестових записів без шифрування. Ключ входу міститься в CRM_ACCESS у полі owner. Запустіть npm start.',
  );
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.error('Файл .env вже існує. Зміни не внесено. Звірте його з .env.example.');
  process.exitCode = 1;
}
