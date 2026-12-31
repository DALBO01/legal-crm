import { officialRate } from './rates.mjs';
import { execute, snapshot, importRows, TABLES } from '../src/core.mjs';
import { personalLinks, changePersonalLink } from '../src/personal-links.mjs';
import { calendarPreferences, withCalendarPreference } from '../src/calendar-preferences.mjs';
import { dashboardLayoutFor, withDashboardLayout } from '../src/dashboard-layout.mjs';
import { favoriteMatterIds, changeMatterFavorite } from '../src/matter-favorites.mjs';
import { reportHTML, reportData } from '../src/reports.mjs';
import { billHTML } from '../src/bill-html.mjs';
import { problem } from './store.mjs';

function viewFor(state, actor, store) {
  const view = snapshot(state, actor);
  view.personalLinks = personalLinks(state, actor);
  view.calendarPreferences = calendarPreferences(state, actor);
  view.dashboardLayout = dashboardLayoutFor(state, actor, view.personalLinks, view);
  view.favoriteMatterIds = favoriteMatterIds(state, actor, view.matters);
  view.localDemo = store.localDemo;
  view.storageLabel = store.storageLabel;
  return view;
}

export async function operate(store, actor, { method, payload: p, revision }) {
  const { state, revision: prior } = await store.read();
  if (!state.users.some((user) => user.id === actor && user.active))
    throw problem(403, 'Профіль недоступний.', 'ACCESS');
  const view = viewFor(state, actor, store);
  let next, result;
  const conflict = () =>
    problem(409, 'Дані вже змінилися. Скопіюйте незбережений текст і оновіть сторінку.', 'VERSION');
  try {
    switch (method) {
      case 'officialRate':
        return await officialRate(p);
      case 'boot':
        return { snapshot: view, revision: prior };
      case 'previewReport':
        return { html: reportHTML(reportData(state, actor, p)) };
      case 'previewBill': {
        const bill = view.bills.find((x) => x.id === p);
        if (!bill) throw problem(404, 'Документ недоступний.');
        return {
          html: billHTML(
            bill,
            view.entities.find((x) => x.id === bill.entityId),
            view.clients.find((x) => x.id === bill.clientId),
            view.matters.find((x) => x.id === bill.matterId),
          ),
        };
      }
      case 'readNoteFile': {
        const file = view.notes.find((n) => n.id === p.id)?.attachments?.find((a) => a.id === p.fileId);
        if (!file || !state.files?.[file.id]) throw problem(404, 'Вкладення недоступне.');
        return { dataURL: state.files[file.id], name: file.name };
      }
      case 'command':
        if (
          !p ||
          typeof p.type !== 'string' ||
          (p.table !== undefined && !TABLES.includes(p.table)) ||
          (p.type === 'noteAttachment' && !p.data?.removeId)
        )
          throw problem(400, 'Неприпустима команда.');
        next = execute(state, actor, p);
        result = next.lastResult;
        break;
      case 'attachNoteFile': {
        if (
          typeof p.dataURL !== 'string' ||
          !/^data:[a-z0-9.+-]+\/[a-z0-9.+-]+;base64,[a-z0-9+/]+=*$/i.test(p.dataURL) ||
          p.dataURL.length > 350000
        )
          throw problem(400, 'Оберіть файл до 250 КіБ.');
        const id = crypto.randomUUID();
        const attachment = {
          id,
          name: p.name,
          mime: p.dataURL.slice(5, p.dataURL.indexOf(';')),
          size: atob(p.dataURL.split(',')[1]).length,
        };
        if (attachment.size > 256000) throw problem(413, 'Вкладення завелике.');
        next = execute(state, actor, { type: 'noteAttachment', id: p.id, data: { attachment } });
        next.files ??= {};
        next.files[id] = p.dataURL;
        break;
      }
      case 'copyNoteFiles': {
        const source = view.notes.find((x) => x.id === p.source);
        if (!source || !view.notes.find((x) => x.id === p.id)?.canEdit)
          throw problem(403, 'Нотатка недоступна.');
        next = state;
        for (const attachment of source.attachments || [])
          next = execute(next, actor, { type: 'noteAttachment', id: p.id, data: { attachment } });
        break;
      }
      case 'savePersonalLink':
        next = changePersonalLink(state, actor, p);
        break;
      case 'removePersonalLink':
        next = changePersonalLink(state, actor, { id: p }, true);
        break;
      case 'saveDashboardLayout':
        next = withDashboardLayout(state, actor, p, view.personalLinks);
        break;
      case 'saveCalendarPreference':
        next = withCalendarPreference(state, actor, p);
        break;
      case 'setMatterFavorite':
        next = changeMatterFavorite(state, actor, view.matters, p);
        break;
      case 'importRows': {
        if (!view.permissions.canConfigure) throw problem(403, 'Потрібні права керівника.');
        if (!Array.isArray(p.rows) || p.rows.length > 1000)
          throw problem(400, 'Імпортуйте не більше 1000 рядків за раз.');
        const {
          state: updated,
          results,
          failures,
        } = importRows(state, actor, p.table, p.rows, p.mapping);
        if (p.dryRun) return { results, failures };
        next = updated;
        result = { results, failures };
        break;
      }
      default:
        throw problem(400, 'Невідома операція.');
    }
  } catch (e) {
    if (e.status) throw e;
    const err = problem(
      e.code === 'ACCESS' ? 403 : 400,
      e instanceof TypeError ? 'Перевірте поля запиту.' : e.message,
      e.code,
    );
    if (e.code === 'MATTER_POSSIBLE_DUPLICATE' || e.code === 'MATTER_DUPLICATE') {
      err.details = e.details;
    }
    throw err;
  }
  if (prior !== revision) throw conflict();
  if (next.files) {
    const used = new Set(
      [...next.notes, ...next.trash.filter((x) => x.table === 'notes').map((x) => x.record)].flatMap(
        (n) => (n.attachments || []).map((a) => a.id),
      ),
    );
    for (const id of Object.keys(next.files)) if (!used.has(id)) delete next.files[id];
  }
  const visible = viewFor(next, actor, store);
  if (!(await store.write(next, prior))) throw conflict();
  return { snapshot: visible, result, revision: prior + 1 };
}
