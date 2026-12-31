import { parseCSV } from '../src/core.mjs';
import { noteText } from '../src/note-document.mjs';

let token = '',
  revision,
  preview;
let queue = Promise.resolve();
const drafts = new Map();
export function signOut() {
  token = '';
  drafts.clear();
  preview = undefined;
  window.location.reload();
}
function login() {
  document.getElementById('app').innerHTML = `<main class="entry"><form id="access-form">
 <h1>Вхід до CRM</h1><p>Введіть особистий ключ, який надав адміністратор робочого простору.</p>
 <label>Ключ доступу<input required type="password" autocomplete="off" spellcheck="false" maxlength="128" name="access"></label>
 <div id="access-error" role="alert"></div>
 <button class="btn primary" type="submit">Увійти</button></form></main>`;
  const form = document.getElementById('access-form');
  form.elements.access.focus();
  return new Promise((resolve) => {
    form.onsubmit = async (event) => {
      event.preventDefault();
      const button = form.querySelector('button');
      button.disabled = true;
      token = form.elements.access.value.trim();
      form.reset();
      try {
        resolve(await post('boot'));
      } catch (e) {
        token = '';
        document.getElementById('access-error').textContent = e.message;
        button.disabled = false;
        form.elements.access.focus();
      }
    };
  });
}
async function post(method, payload) {
  const res = await fetch('/api', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: JSON.stringify({ method, payload, revision }),
    redirect: 'error',
    cache: 'no-store',
    credentials: 'omit',
  });
  const data = await res.json();
  if (!res.ok)
    throw Object.assign(Error(data.error || 'Помилка запиту.'), {
      status: res.status,
      code: data.code,
      details: data.details,
    });
  if (data.revision !== undefined) revision = data.revision;
  return data;
}
const services = {
  advocate: 'https://lk.unba.org.ua/',
  court: 'https://cabinet.court.gov.ua/login/',
  caseStatus: 'https://court.gov.ua/fair/',
  sign: 'https://czo.gov.ua/sign/',
};
function link(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password)
    throw Error('Вкажіть HTTPS-посилання без пароля.');
  return url.href;
}
function openURL(value) {
  window.open(link(value), '_blank', 'noopener,noreferrer');
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
function pick(accept = '') {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.oncancel = () => resolve(null);
    input.onchange = () => resolve(input.files[0]);
    input.click();
  });
}
function printPage(html) {
  const frame = document.createElement('iframe');
  frame.className = 'print-frame';
  frame.setAttribute('sandbox', 'allow-same-origin allow-modals');
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60000);
  };
  document.body.append(frame);
}
async function action(name, p, state) {
  switch (name) {
    case 'boot':
      try {
        return await post(name);
      } catch (e) {
        if (!state && e.status === 401) return login();
        throw e;
      }
    case 'openService':
      return openURL(services[p]);
    case 'openCourtSource':
      return openURL(services.caseStatus);
    case 'openPersonalLink':
      return openURL(state.personalLinks.find((x) => x.id === p)?.url);
    case 'openNoteLink': {
      if (/^mailto:[^?\s]+@[^?\s]+$/i.test(p.href)) {
        location.href = p.href;
        return;
      }
      return openURL(p.href);
    }
    case 'openLink': {
      const m = state.matters.find((x) => x.id === p.id);
      const c = state.clients.find((x) => x.id === p.id);
      if (p.table === 'clientContracts')
        return openURL(c.frameworkPath || c.contractPath || c.frameworkContractPath);
      if (p.table === 'contracts') return openURL(m.resolvedContract?.path || m.contractPath);
      const r = state[p.table].find((x) => x.id === p.id);
      return openURL(p.folderId ? r.folders.find((f) => f.id === p.folderId).path : r.path);
    }
    case 'pickDocument':
    case 'pickFolder': {
      const input = await requestLink();
      if (!input) return;
      const path = link(input);
      return name === 'pickDocument'
        ? path
        : post('command', {
            type: 'attachFolder',
            table: p.table,
            id: p.id,
            data: { path, replaceId: p.replaceId },
          });
    }
    case 'copyContactField':
      return navigator.clipboard.writeText(p.value);
    case 'copyCriminalProceedingNumber':
    case 'copyCourtNumber':
      return navigator.clipboard.writeText(
        state.matters.find((x) => x.id === p)[
          name === 'copyCourtNumber' ? 'courtNumber' : 'criminalProceedingNumber'
        ],
      );
    case 'importCSV': {
      const file = await pick('.csv');
      if (!file) return;
      return parseCSV(await file.text());
    }
    case 'importRows': {
      const response = await post(name, p);
      return { ...response, ...response.result };
    }
    case 'previewBill':
      return (await post(name, p)).html;
    case 'printBill':
      return printPage((await post('previewBill', p)).html);
    case 'previewReport': {
      const { html } = await post(name, p);
      preview = { token: crypto.randomUUID(), html };
      return preview;
    }
    case 'printReport':
    case 'generateReport':
      if (!preview || p.token !== preview.token) throw Error('Сформуйте попередній перегляд.');
      if (name === 'printReport') return printPage(preview.html);
      return download(new Blob([preview.html], { type: 'text/html;charset=utf-8' }), 'report.html');
    case 'importNote': {
      const file = await pick('.txt,.md');
      return file ? [{ title: file.name, text: await file.text() }] : [];
    }
    case 'printNote': {
      const note = state.notes.find((n) => n.id === p);
      const pre = document.createElement('pre');
      pre.style.whiteSpace = 'pre-wrap';
      pre.textContent = note.title + '\n\n' + noteText(note.content);
      return printPage(pre.outerHTML);
    }
    case 'exportNote': {
      const note = state.notes.find((n) => n.id === p.id);
      return download(
        new Blob([p.format === 'md' ? p.markdown : noteText(note.content)], {
          type: 'text/plain;charset=utf-8',
        }),
        'note.' + p.format,
      );
    }
    case 'attachNoteFile': {
      const file = await pick();
      if (!file) return;
      if (file.size > 256000) throw Error('Оберіть файл до 250 КіБ.');
      const dataURL = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      return post(name, { id: p, name: file.name, dataURL });
    }
    case 'saveNoteFile': {
      const file = await post('readNoteFile', p);
      const raw = atob(file.dataURL.split(',')[1]);
      return download(
        new Blob([Uint8Array.from(raw, (c) => c.charCodeAt(0))], { type: 'application/octet-stream' }),
        file.name,
      );
    }
    case 'matterDraftSave':
      drafts.set(p.id, p);
      return;
    case 'matterDraftRead':
      return drafts.get(p.id);
    case 'matterDraftRemove':
      if (drafts.get(p.id)?.text === p.text) drafts.delete(p.id);
      return;
    case 'saveDashboardLayout':
      return (await post(name, p)).snapshot.dashboardLayout;
    case 'copyNoteFiles':
    case 'savePersonalLink':
    case 'removePersonalLink':
    case 'setMatterFavorite':
      return (await post(name, p)).snapshot;
    default:
      return post(name, p);
  }
}
export function request(name, payload, state) {
  const current = queue.then(() => action(name, payload, state));
  queue = current.catch(() => {});
  return current;
}

function requestLink() {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'link-dialog';
    dialog.innerHTML = `<form><label>HTTPS-посилання<input type="url" required placeholder="https://" autofocus></label>
   <p role="alert"></p><div class="actions"><button type="button" class="btn">Скасувати</button><button class="btn primary" type="submit">Вставити</button></div></form>`;
    document.body.append(dialog);
    dialog.querySelector('button[type=button]').onclick = () => dialog.close();
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      try {
        dialog.close(link(dialog.querySelector('input').value));
      } catch {
        dialog.querySelector('p').textContent = 'Вкажіть дійсну HTTPS-адресу без даних входу.';
      }
    };
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue);
    };
    dialog.showModal();
  });
}
