const { app, BrowserWindow, session, shell } = require('electron');
const { existsSync } = require('node:fs');
const path = require('node:path');
let local;
app.setPath('userData', path.join(app.getPath('appData'), 'LegalCRM-Standalone'));
app
  .whenReady()
  .then(async () => {
    const file = path.resolve(__dirname, '../.env');
    if (existsSync(file)) process.loadEnvFile(file);
    const remote = process.env.CRM_DESKTOP_URL;
    if (remote && (!remote.startsWith('https://') || new URL(remote).origin !== remote))
      throw Error('Перевірте CRM_DESKTOP_URL.');
    if (!remote) local = await (await import('../server/node.mjs')).start(process.env, 0);
    const url = remote || local.url;
    const w = new BrowserWindow({
      width: 1320,
      height: 890,
      minWidth: 980,
      minHeight: 680,
      webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
    });
    session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
    w.webContents.on('will-navigate', (e, to) => {
      if (new URL(to).origin !== url) e.preventDefault();
    });
    w.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https:\/\//i.test(url)) void shell.openExternal(url);
      return { action: 'deny' };
    });
    await w.loadURL(url);
  })
  .catch((error) => {
    console.error(error.message);
    app.quit();
  });
app.on('window-all-closed', () => {
  local?.server.close();
  app.quit();
});
