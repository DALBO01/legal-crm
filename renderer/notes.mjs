import { workAppearance } from './workspaces.mjs';
import { dateKey, clock } from '../src/kyiv-calendar.mjs';
import { createNoteEditor } from './note-editor.mjs';
import {
  emptyNoteDoc,
  noteText,
  noteTasks,
  noteLinks,
  noteTags,
  normalizeNoteDoc,
} from '../src/note-document.mjs';

export function createNotesModule(ctx) {
  const { esc, icon, api, command, getState, showModal, closeModal, toast } = ctx;
  const $ = (s) => document.querySelector(s);
  let id = null,
    filter = 'all',
    tag = '',
    search = '',
    sort = 'modified',
    info = false,
    hideTags = true,
    hideList = false,
    theme = 'white',
    editor = null,
    draft = null,
    dirty = false,
    savePromise = null,
    timer = null,
    actor = null,
    history = [],
    future = [],
    actionQueue = Promise.resolve(),
    board = false,
    formatting = false,
    menuVisible = false;
  globalThis.noteImageCache = new Map();
  const state = () => getState();
  const note = () => state()?.notes.find((n) => n.id === id);
  const date = (v) =>
    new Date(v).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'short' });
  const mini = (name, title, action, attrs = '') =>
    `<button type="button" class="icon-btn" data-note-action="${action}" title="${esc(title)}" aria-label="${esc(title)}" ${attrs}>${icon(name)}</button>`;
  const btn = (label, action, attrs = '', style = '') =>
    `<button type="button" class="btn ${style}" data-note-action="${action}" ${attrs}>${label}</button>`;
  const all = () =>
    filter === 'trash'
      ? (state()?.trash || [])
          .filter((t) => t.table === 'notes')
          .map((t) => ({ ...t.record, trashId: t.id, deletedAt: t.deletedAt, canEdit: false }))
      : state()?.notes || [];
  function rows() {
    let notes = all().filter(
      (n) => filter === 'trash' || (filter === 'archive' ? n.archived : !n.archived),
    );
    if (filter === 'private') notes = notes.filter((n) => n.visibility === 'private');
    if (filter === 'shared') notes = notes.filter((n) => n.visibility === 'shared');
    if (filter === 'untagged') notes = notes.filter((n) => !n.tags.length);
    if (filter === 'pinned') notes = notes.filter((n) => n.pinned);
    if (filter === 'today') {
      const d = dateKey();
      notes = notes.filter(
        (n) => Number.isFinite(Date.parse(n.createdAt)) && dateKey(n.createdAt) === d,
      );
    }
    if (filter === 'todo')
      notes = notes.filter((n) => {
        const t = noteTasks(n.content);
        return t.total > t.done;
      });
    if (tag) notes = notes.filter((n) => n.tags.some((t) => t === tag || t.startsWith(tag + '/')));
    const tokens = search.match(/"[^"]+"|\S+/g) || [];
    notes = notes.filter((n) => {
      const text = (
        n.title +
        ' ' +
        noteText(n.content) +
        ' ' +
        n.tags.join(' ') +
        ' ' +
        (n.attachments || []).map((a) => a.name).join(' ')
      ).toLocaleLowerCase('uk');
      return tokens.every((t) => {
        const excluded = t.startsWith('-');
        if (excluded) t = t.slice(1);
        let match;
        if (t.startsWith('#'))
          match = n.tags.some((tag) =>
            tag.toLocaleLowerCase('uk').startsWith(t.slice(1).toLocaleLowerCase('uk')),
          );
        else match = text.includes(t.replace(/^"|"$/g, '').toLocaleLowerCase('uk'));
        return excluded ? !match : match;
      });
    });
    return notes.sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        (sort === 'title'
          ? a.title.localeCompare(b.title, 'uk')
          : String(b[sort === 'created' ? 'createdAt' : 'updatedAt']).localeCompare(
              String(a[sort === 'created' ? 'createdAt' : 'updatedAt']),
            )),
    );
  }
  function tags() {
    const counts = new Map();
    for (const n of state()?.notes || [])
      if (!n.archived)
        for (const t of n.tags) {
          const parts = t.split('/');
          for (let i = 1; i <= parts.length; i++) {
            const key = parts.slice(0, i).join('/');
            counts.set(key, (counts.get(key) || 0) + 1);
          }
        }
    return [...counts].sort((a, b) => a[0].localeCompare(b[0], 'uk'));
  }
  const filters = [
    ['all', 'document', 'Усі нотатки'],
    ['private', 'lock', 'Особисті'],
    ['shared', 'clients', 'Спільні'],
    ['pinned', 'bell', 'Закріплені'],
    ['today', 'calendar', 'Сьогодні'],
    ['untagged', 'list', 'Без тегів'],
    ['todo', 'tasks', 'До виконання'],
    ['archive', 'folder', 'Архів'],
    ['trash', 'trash', 'Кошик'],
  ];
  function sidebar() {
    return `<div class="notes-nav-head"><h2>Нотатки</h2><div class="note-view-controls">${mini('download', 'Імпортувати нотатки', 'import')}${mini('close', 'Закрити меню', 'toggle-tags')}</div></div><div class="notes-filters">${filters.map(([key, i, label]) => `<button type="button" data-note-action="filter" data-value="${key}" class="${filter === key && !tag ? 'active' : ''}">${icon(i)}<span>${label}</span></button>`).join('')}</div><div class="notes-tag-heading"><span>Теги</span>${mini('edit', 'Перейменувати тег', 'rename-tag')}</div><div class="notes-tags">${tags()
      .map(
        ([key, count]) =>
          `<button data-note-action="tag" data-tag="${esc(key)}" class="${tag === key ? 'active' : ''}" style="padding-left:${12 + (key.split('/').length - 1) * 11}px"><span class="tag-hash">#</span><span>${esc(key.split('/').at(-1))}</span><small>${count}</small></button>`,
      )
      .join('')}</div>`;
  }
  const plural = new Intl.PluralRules('uk-UA');
  const unit = (n, one, few, many) => ({ one, few, many })[plural.select(n)] || many;
  const noteCount = (n) => n + ' ' + unit(n, 'нотатка', 'нотатки', 'нотаток');
  function item(n) {
    const tasks = noteTasks(n.content);
    const text = noteText(n.content).replace(/\s+/g, ' ').trim();
    const special = n.color || 'blue';
    const last = n.updatedAt || n.createdAt;
    const stamp = Number.isFinite(Date.parse(last))
      ? dateKey(last) === dateKey()
        ? clock(last)
        : date(last)
      : '';
    return `<button type="button" class="note-list-row note-color-${esc(special)} ${n.id === id ? 'selected' : ''}" data-note-action="select" data-id="${esc(n.id)}" aria-current="${n.id === id}">
   <div><i aria-hidden="true"></i><strong>${esc(n.title || 'Без назви')}</strong>${n.pinned ? '<span class="note-star" aria-label="Закріплено">' + icon('star') + '</span>' : ''}</div>
   <p>${esc(text.slice(0, board ? 380 : 145) || 'Без тексту')}</p>
   ${
     n.tags.length
       ? `<div class="note-row-tags">${n.tags
           .slice(0, board ? 3 : 2)
           .map((t) => `<span>#${esc(t)}</span>`)
           .join('')}</div>`
       : ''
   }
   <footer><time>${esc(stamp)}</time>
    <span title="${n.visibility === 'shared' ? 'Спільна' : 'Особиста'}">${icon(n.visibility === 'shared' ? 'clients' : 'lock')}</span>
    ${tasks.total ? `<span title="Виконано">${icon('check')}${tasks.done}/${tasks.total}</span>` : ''}
    ${n.attachments?.length ? `<span title="Вкладення">${icon('folder')}${n.attachments.length}</span>` : ''}
   </footer></button>`;
  }
  function list() {
    const notes = rows(),
      scope = tag ? '#' + tag : filters.find((x) => x[0] === filter)?.[2] || 'Усі нотатки';
    const filtered = tag || filter !== 'all';
    const headline = filtered
      ? `<button type="button" data-note-action="reset-scope" class="notes-reset" title="Показати всі нотатки"><span>${esc(scope)}</span>${icon('close')}</button>`
      : `<span>${esc(scope)}</span>`;
    const seg = (key, title, name, on) =>
      `<button type="button" data-note-action="board" data-view="${key}" class="${on ? 'active' : ''}" aria-pressed="${on}">${icon(name)}${title}</button>`;
    return `<div class="notes-library">
   <header class="notes-hero work-water"><i class="work-wave"></i><div><h1>Нотатки</h1>${headline}</div>
   ${mini('plus', 'Нова нотатка', 'new', 'aria-keyshortcuts="Meta+N"')}</header>
   <div class="notes-list-search">
    <label class="search-field notes-search-field">${icon('search')}<input id="note-search" type="search" aria-label="Пошук нотаток" placeholder="Текст, назва або #тег" value="${esc(search)}"></label>
    ${mini('filter', 'Фільтри й теги', 'toggle-tags', 'aria-controls="notes-nav"')}
   </div>
   <div class="notes-list-sort">
    <div class="notes-view-switch" role="group" aria-label="Вигляд нотаток">${seg('list', 'Список', 'list', !board)}${seg('cards', 'Картки', 'board', board)}</div>
    <span role="status">${noteCount(notes.length)}</span>
    <select id="note-sort" aria-label="Сортування нотаток">
     ${[
       ['modified', 'За змінами'],
       ['created', 'За створенням'],
       ['title', 'За назвою'],
     ]
       .map(([v, t]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${t}</option>`)
       .join('')}
    </select>
   </div></div>
   <div class="notes-list-items ${board ? 'notes-board' : ''}">
    ${notes.map(item).join('') || `<p class="notes-list-empty">${search ? 'За цим запитом нічого не знайдено.' : filtered ? 'У цьому розділі ще немає нотаток.' : 'Натисніть «+», щоб створити особисту нотатку.'}</p>`}
   </div>`;
  }
  const formatButton = (label, title, format) =>
    `<button type="button" data-note-action="format" data-format="${format}" title="${title}" aria-label="${title}">${label}</button>`;
  function toolbar(n) {
    return `<div class="note-editor-top"><div class="note-view-controls">${mini('list', 'До списку нотаток', 'browse')}${mini('arrow', 'Попередня нотатка', 'back', history.length ? '' : 'disabled')}${mini('chevron', 'Наступна нотатка', 'forward', future.length ? '' : 'disabled')}</div><div class="note-document-actions">${filter === 'trash' ? btn('Відновити', 'restore') : mini('star', n?.pinned ? 'Відкріпити' : 'Закріпити', 'pin', 'aria-pressed="' + !!n.pinned + '"')}${n?.canEdit ? mini('folder', n.archived ? 'Повернути з архіву' : 'Архівувати', 'archive') : ''}${n?.canShare && filter !== 'trash' ? mini('clients', 'Доступ і прив’язки', 'share') : ''}${n?.canEdit ? mini('plus', 'Додати файл або зображення', 'attachment') : ''}${n?.canEdit ? btn('Aa', 'formatting', 'title="Форматування"', 'note-format-toggle') : ''}${mini('help', 'Інформація про нотатку', 'info', 'aria-pressed="' + info + '"')}${mini('down', 'Дії з нотаткою', 'menu')}</div></div>${n?.canEdit && filter !== 'trash' ? `<div class="note-format-bar" ${formatting ? '' : 'hidden'}>${formatButton('<b>B</b>', 'Жирний · ⌘B', 'bold')}${formatButton('<i>I</i>', 'Курсив · ⌘I', 'italic')}${formatButton('<u>U</u>', 'Підкреслення · ⌘U', 'underline')}${formatButton('<s>S</s>', 'Закреслення', 'strike')}${formatButton('H1', 'Заголовок 1', 'h1')}${formatButton('H2', 'Заголовок 2', 'h2')}${formatButton('≡', 'Маркований список', 'bullet')}${formatButton('1.', 'Нумерований список', 'ordered')}${formatButton('☑', 'Список справ', 'task')}${formatButton('❝', 'Цитата', 'quote')}${formatButton('&lt;/&gt;', 'Блок коду', 'code')}${formatButton('▦', 'Таблиця', 'table')}${formatButton('⌄', 'Згортаний розділ', 'details')}${formatButton('━', 'Розділювач', 'rule')}${mini('external', 'Посилання', 'link')}${mini('folder', 'Додати файл або зображення', 'attachment')}</div>` : ''}`;
  }
  function pane() {
    const n = all().find((n) => n.id === id);
    if (!n)
      return `<div class="note-empty-editor">
    <div class="notes-illustration" aria-hidden="true"><i></i><i></i><span>${icon('edit')}</span></div>
    <h3>${all().length ? 'Виберіть нотатку' : 'Перша нотатка'}</h3>
    <p>${all().length ? 'Відкрийте запис зі списку або створіть новий.' : 'Запишіть деталі зустрічі або план роботи у справі. Нові нотатки бачите лише ви, доки не відкриєте доступ.'}</p>
    <div class="note-shortcut"><kbd>⌘</kbd><kbd>N</kbd> Нова нотатка</div>
   </div>`;
    return `${toolbar(n)}<div class="note-editor-layout ${info ? 'with-info' : ''}"><div class="note-paper ${theme} note-color-${n.color || 'blue'}"><div class="note-context">${n.canEdit ? `<div class="note-colors" aria-label="Колір нотатки">${['blue', 'yellow', 'green', 'rose', 'purple'].map((c) => `<button data-note-action="color" data-color="${c}" class="note-color-${c} ${c === (n.color || 'blue') ? 'active' : ''}" title="${{ blue: 'Блакитний', yellow: 'Жовтий', green: 'Зелений', rose: 'Рожевий', purple: 'Лавандовий' }[c]}" aria-pressed="${c === (n.color || 'blue')}" aria-label="${{ blue: 'Блакитний', yellow: 'Жовтий', green: 'Зелений', rose: 'Рожевий', purple: 'Лавандовий' }[c]}"></button>`).join('')}</div>` : ''}${n.visibility === 'private' ? icon('lock') + 'Особиста нотатка' : icon('clients') + 'Спільна нотатка'}${n.matterId ? `<button data-note-action="open-matter" data-id="${n.matterId}">${esc(state().matters.find((m) => m.id === n.matterId)?.number || 'Справа')}</button>` : ''}${n.clientId ? `<button data-note-action="open-client" data-id="${n.clientId}">${esc(state().clients.find((c) => c.id === n.clientId)?.name || 'Клієнт')}</button>` : ''}</div><input id="note-title" class="note-title-input" aria-label="Назва нотатки" value="${esc(n.title)}" maxlength="250" ${n.canEdit ? '' : 'readonly'}><div id="note-editor"></div><div class="note-attachments" id="note-attachments">${attachments(n)}</div><div class="note-tags-edit"><span>#</span><input id="note-tags" aria-label="Теги нотатки" placeholder="теги, через кому" value="${esc(n.tags.join(', '))}" ${n.canEdit ? '' : 'readonly'}></div></div><aside class="note-info" id="note-info" ${info ? '' : 'hidden'}>${information(n)}</aside></div><div class="note-editor-footer"><span id="note-save-status">${n.canEdit ? 'Збережено' : 'Лише перегляд'}</span><span id="note-word-count"></span>${mini('search', 'Знайти та замінити', 'find')}${mini('maximize', hideList ? 'Показати список' : 'Зосереджений режим', 'focus', 'aria-pressed="' + hideList + '"')}</div>`;
  }
  function attachments(n) {
    return (n.attachments || [])
      .map(
        (a) =>
          `<div class="note-file"><span>${icon('document')}<strong>${esc(a.name)}</strong><small>${Math.ceil(a.size / 1024)} КБ</small></span>${a.mime.startsWith('image/') ? mini('plus', 'Вставити зображення в текст', 'insert-image', `data-file="${a.id}"`) : ''}${mini('download', 'Зберегти копію файла', 'save-file', `data-file="${a.id}"`)}${n.canEdit ? mini('close', 'Від’єднати файл', 'detach-file', `data-file="${a.id}"`) : ''}</div>`,
      )
      .join('');
  }
  function information(n) {
    const links = noteLinks(dirty && draft ? draft.content : n.content),
      back = (state()?.notes || []).filter((x) => x.id !== n.id && noteLinks(x.content).includes(n.id));
    return `<h3>Інформація</h3><dl><dt>Створено</dt><dd>${date(n.createdAt)}</dd><dt>Оновлено</dt><dd>${date(n.updatedAt)}</dd><dt>Автор</dt><dd>${esc(state().users.find((u) => u.id === n.creatorId)?.name || '—')}</dd></dl><h4>Зміст</h4><div id="note-outline"></div><h4>Посилання</h4>${links.map((id) => `<button data-note-action="select" data-id="${id}">${esc(state().notes.find((n) => n.id === id)?.title || 'Недоступна нотатка')}</button>`).join('') || '<p>Немає</p>'}<h4>Зворотні посилання</h4>${back.map((n) => `<button data-note-action="select" data-id="${n.id}">${esc(n.title)}</button>`).join('') || '<p>Немає</p>'}<h4>Версії</h4>${
      (n.history || [])
        .slice()
        .reverse()
        .map(
          (h, i) =>
            `<button data-note-action="history" data-index="${n.history.length - 1 - i}">${date(h.at)} · ${esc(h.title)}</button>`,
        )
        .join('') || '<p>Немає попередніх версій</p>'
    }<h4>Вигляд</h4><select id="note-theme" aria-label="Колір аркуша"><option value="white">Білий</option><option value="paper">Паперовий</option><option value="night">Темний</option></select>`;
  }
  function view() {
    if (actor !== state()?.actor.id) {
      clear();
      actor = state()?.actor.id;
      filter = 'all';
      tag = '';
      search = '';
      history = [];
      future = [];
      board = false;
      formatting = false;
    }
    return `<div ${workAppearance(state())} class="work-surface notes-shell ${menuVisible ? 'notes-menu-open' : ''} ${board ? 'board-mode' : ''} ${hideTags ? 'hide-tags' : ''} ${hideList ? 'hide-list' : ''}"><aside class="notes-nav" id="notes-nav">${sidebar()}</aside><section class="notes-list" id="notes-list">${list()}</section><section class="notes-editor" id="notes-editor-pane">${pane()}</section></div>`;
  }
  function status(text, error = false) {
    const el = $('#note-save-status');
    if (el) {
      el.textContent = text;
      el.classList.toggle('error', error);
    }
  }
  function schedule() {
    dirty = true;
    status('Збереження…');
    clearTimeout(timer);
    timer = setTimeout(() => flush().catch(() => {}), 180);
    counts();
  }
  async function flush() {
    if (savePromise) {
      await savePromise;
      if (dirty) return flush();
      return;
    }
    if (!dirty || !draft || !note()?.canEdit) return;
    const captured = structuredClone(draft),
      currentId = id,
      owner = actor;
    dirty = false;
    savePromise = (async () => {
      try {
        await command({
          type: 'save',
          table: 'notes',
          id: currentId,
          version: note().version,
          data: captured,
        });
        if (actor === owner && id === currentId) {
          status(dirty ? 'Збереження…' : 'Збережено');
          updateList();
        }
      } catch (e) {
        if (actor === owner) {
          dirty = true;
          status(e.code === 'VERSION' ? 'Конфлікт змін — збережіть копію' : 'Не збережено', true);
          if (e.code === 'VERSION')
            toast(
              'Нотатка змінилася в іншому вікні. Ваш текст залишився в редакторі; у меню можна зберегти його окремою копією.',
              true,
            );
        }
        throw e;
      } finally {
        savePromise = null;
      }
    })();
    await savePromise;
    if (dirty) return flush();
  }
  function counts() {
    if (!editor) return;
    const text = noteText(editor.getJSON()),
      words = text ? text.split(/\s+/u).length : 0;
    const el = $('#note-word-count');
    if (el)
      el.textContent = `${words} ${unit(words, 'слово', 'слова', 'слів')} · ${[...text].length} ${unit([...text].length, 'символ', 'символи', 'символів')}`;
    const outline = $('#note-outline');
    if (outline) {
      const headings = [
        ...document.querySelectorAll(
          '.note-prose h1,.note-prose h2,.note-prose h3,.note-prose h4,.note-prose h5,.note-prose h6',
        ),
      ];
      outline.innerHTML =
        headings
          .map(
            (h, i) =>
              `<button data-note-action="outline" data-index="${i}">${esc(h.textContent)}</button>`,
          )
          .join('') || '<p>Додайте заголовки</p>';
    }
  }
  function updateList() {
    const listEl = $('#notes-list');
    if (listEl) {
      const at = listEl.querySelector('.notes-list-items')?.scrollTop || 0;
      const input = $('#note-search'),
        focused = document.activeElement === input,
        position = input?.selectionStart;
      listEl.innerHTML = list();
      wireList();
      if (!focused) listEl.querySelector('.notes-list-items').scrollTop = at;
      if (focused) {
        $('#note-search').focus();
        $('#note-search').setSelectionRange(position, position);
      }
    }
    const nav = $('#notes-nav');
    if (nav) nav.innerHTML = sidebar();
  }
  function wireList() {
    $('#note-search')?.addEventListener('input', (e) => {
      search = e.target.value;
      updateList();
    });
    $('#note-sort')?.addEventListener('change', (e) => {
      sort = e.target.value;
      updateList();
    });
  }
  async function loadImages(n) {
    for (const a of n.attachments || [])
      if (a.mime.startsWith('image/')) {
        try {
          const file = await api('readNoteFile', { id: n.id, fileId: a.id });
          if (actor !== state()?.actor.id || id !== n.id) return;
          globalThis.noteImageCache.set('crm-note-file:' + a.id, file.dataURL);
          for (const img of document.querySelectorAll(`img[data-note-file="${a.id}"]`))
            img.src = file.dataURL;
        } catch {}
      }
  }
  function mount() {
    const owner = state()?.actor.id;
    if (owner !== actor) {
      clear();
      actor = owner;
      filter = 'all';
      id = null;
      search = '';
      tag = '';
      history = [];
      future = [];
    }
    if (!$('#notes-editor-pane')) return;
    if (!id || !all().some((n) => n.id === id)) {
      id = rows()[0]?.id || null;
      $('#notes-editor-pane').innerHTML = pane();
      updateList();
    }
    const n = all().find((n) => n.id === id);
    wireList();
    if (!n) {
      editor?.destroy();
      editor = null;
      draft = null;
      hideList = false;
      $('.notes-shell')?.classList.remove('hide-list', 'note-mobile-editor');
      return;
    }
    editor?.destroy();
    if (!dirty) draft = { title: n.title, content: structuredClone(n.content), tags: [...n.tags] };
    editor = createNoteEditor({
      element: $('#note-editor'),
      content: draft.content,
      editable: n.canEdit && filter !== 'trash',
      onUpdate: (doc) => {
        draft.content = doc;
        schedule();
      },
      onSelection: () => {
        for (const b of document.querySelectorAll('[data-format]'))
          b.classList.toggle(
            'active',
            editor?.isActive(
              {
                bold: 'bold',
                italic: 'italic',
                underline: 'underline',
                strike: 'strike',
                bullet: 'bulletList',
                ordered: 'orderedList',
                task: 'taskList',
                quote: 'blockquote',
                code: 'codeBlock',
                table: 'table',
                details: 'details',
              }[b.dataset.format] || '',
            ),
          );
      },
      onLink: (href) => openLink(href).catch((e) => toast(e.message, true)),
    });
    $('#note-title').addEventListener('input', (e) => {
      draft.title = e.target.value;
      schedule();
    });
    $('#note-tags').addEventListener('change', (e) => {
      draft.tags = e.target.value
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      schedule();
    });
    $('#note-theme')?.addEventListener('change', (e) => {
      theme = e.target.value;
      $('.note-paper').className = 'note-paper ' + theme + ' note-color-' + (n.color || 'blue');
    });
    if ($('#note-theme')) $('#note-theme').value = theme;
    counts();
    loadImages(n);
  }
  async function choose(next, push = true) {
    await flush();
    board = false;
    $('.notes-shell')?.classList.remove('board-mode');
    if (!state()?.notes.some((n) => n.id === next) && !all().some((n) => n.id === next)) {
      toast('Нотатка недоступна.', true);
      return;
    }
    if (push && id && id !== next) {
      history.push(id);
      future = [];
    }
    id = next;
    $('.notes-shell')?.classList.add('note-mobile-editor');
    globalThis.noteImageCache.clear();
    editor?.destroy();
    editor = null;
    const paneEl = $('#notes-editor-pane');
    if (!paneEl) return;
    paneEl.innerHTML = pane();
    updateList();
    mount();
  }
  async function newNote(defaults = {}) {
    const pane = $('#notes-editor-pane');
    if (pane) pane.inert = true;
    try {
      await flush();
      const r = await command({
        type: 'save',
        table: 'notes',
        data: {
          title: 'Нова нотатка',
          content: emptyNoteDoc(),
          tags: tag ? [tag] : [],
          visibility: 'private',
          ...defaults,
        },
      });
      filter = 'all';
      search = '';
      tag = '';
      await choose(r.id);
      $('#note-title')?.focus();
      $('#note-title')?.select();
    } finally {
      if (pane) pane.inert = false;
      $('#note-title')?.focus();
    }
  }
  async function openLink(href) {
    await flush();
    if (href?.startsWith('crm-note:')) await choose(href.slice(9));
    else if (/^(https:\/\/|mailto:)/i.test(href)) await api('openNoteLink', { id, href });
  }
  function shareDialog() {
    const n = note();
    const people = state().users.filter(
      (u) => u.active && u.role !== 'reception' && u.id !== n.creatorId,
    );
    showModal(
      'Доступ і прив’язки',
      `<form id="note-sharing"><div class="form-grid"><div class="field full"><label for="note-visibility">Видимість</label><select id="note-visibility" name="visibility"><option value="private" ${n.visibility === 'private' ? 'selected' : ''}>Лише я</option><option value="shared" ${n.visibility === 'shared' ? 'selected' : ''}>Обрані працівники</option></select></div><div class="field"><label>Справа</label><select name="matterId"><option value="">Без прив’язки</option>${state()
        .matters.filter((m) => m.canWrite)
        .map(
          (m) =>
            `<option value="${m.id}" ${n.matterId === m.id ? 'selected' : ''}>${esc(m.number + ' · ' + m.title)}</option>`,
        )
        .join(
          '',
        )}</select></div><div class="field"><label>Клієнт</label><select name="clientId"><option value="">Без прив’язки</option>${state()
        .clients.map(
          (c) =>
            `<option value="${c.id}" ${n.clientId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`,
        )
        .join(
          '',
        )}</select></div><div class="field full note-financial-field"><label class="check" for="note-financial"><input id="note-financial" type="checkbox" name="financial" ${n.financial ? 'checked' : ''}><span>Містить фінансові відомості</span></label><span class="hint">Доступ лише учасникам обраної справи з правом перегляду фінансів.</span></div></div><div class="note-access-people">${people.map((u) => `<div><span>${esc(u.name)}</span><label class="check"><input type="checkbox" name="memberIds" value="${u.id}" ${n.memberIds.includes(u.id) ? 'checked' : ''}>Перегляд</label><label class="check"><input type="checkbox" name="editorIds" value="${u.id}" ${n.editorIds.includes(u.id) ? 'checked' : ''}>Редагування</label></div>`).join('')}</div></form>`,
      `${ctx.button('Скасувати', 'close-modal')}<button class="btn primary" type="submit" form="note-sharing">Зберегти</button>`,
    );
    $('#note-sharing').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      try {
        await command({
          type: 'save',
          table: 'notes',
          id: n.id,
          version: note().version,
          data: {
            visibility: f.get('visibility'),
            matterId: f.get('matterId'),
            clientId: f.get('clientId'),
            financial: f.has('financial'),
            memberIds: f.getAll('memberIds'),
            editorIds: f.getAll('editorIds'),
          },
        });
        closeModal(true);
        await choose(n.id, false);
      } catch (e) {
        ctx.dialogError(e);
      }
    });
  }
  function menu() {
    const n = all().find((n) => n.id === id);
    showModal(
      'Дії з нотаткою',
      `<div class="note-menu">${filter !== 'trash' ? btn('Зберегти окрему копію', 'duplicate') + ['md', 'txt'].map((f) => btn('Експортувати ' + f.toUpperCase(), 'export', `data-format="${f}"`)).join('') + btn('Друк / PDF', 'print') : ''}${filter === 'trash' ? btn('Видалити назавжди', 'purge', '', 'danger') : n?.canShare ? btn('До кошика', 'trash', '', 'danger') : ''}</div>`,
      ctx.button('Закрити', 'close-modal'),
      'small',
    );
  }
  function findDialog() {
    showModal(
      'Знайти та замінити',
      `<form id="note-find"><div class="field"><label>Знайти</label><input name="find" required autocomplete="off"></div><div class="field"><label>Замінити на</label><input name="replace" autocomplete="off"></div></form>`,
      `${ctx.button('Закрити', 'close-modal')}<button class="btn primary" form="note-find" type="submit">${note()?.canEdit ? 'Замінити всі' : 'Знайти'}</button>`,
      'small',
    );
    $('#note-find').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target),
        find = f.get('find'),
        replace = f.get('replace');
      if (!find) return;
      if (note()?.canEdit) {
        const changes = [];
        editor.state.doc.descendants((n, pos) => {
          if (!n.isText) return;
          let index = n.text.indexOf(find);
          while (index !== -1) {
            changes.push({ from: pos + index, to: pos + index + find.length });
            index = n.text.indexOf(find, index + find.length);
          }
        });
        let tr = editor.state.tr;
        for (const c of changes.reverse()) tr = tr.insertText(replace, c.from, c.to);
        editor.view.dispatch(tr);
        closeModal(true);
      } else {
        let found = false;
        editor.state.doc.descendants((n, pos) => {
          if (found || !n.isText) return;
          const index = n.text.indexOf(find);
          if (index >= 0) {
            editor.commands.setTextSelection({ from: pos + index, to: pos + index + find.length });
            editor.commands.scrollIntoView();
            found = true;
          }
        });
        if (!found) toast('Текст не знайдено.');
      }
    });
  }
  async function action(action, d, element) {
    if (action === 'formatting') {
      formatting = !formatting;
      $('.note-format-bar').hidden = !formatting;
      return;
    }
    if (action === 'board') {
      await flush();
      board = d.view === 'cards';
      $('.notes-shell').classList.toggle('board-mode', board);
      updateList();
      return;
    }
    if (action === 'color') {
      await flush();
      await command({
        type: 'save',
        table: 'notes',
        id,
        version: note().version,
        data: { color: d.color },
      });
      await choose(id, false);
      return;
    }
    if (action === 'format') {
      if (!editor || !note()?.canEdit) return;
      const chain = editor.chain().focus();
      const commands = {
        bold: () => chain.toggleBold(),
        italic: () => chain.toggleItalic(),
        underline: () => chain.toggleUnderline(),
        strike: () => chain.toggleStrike(),
        h1: () => chain.toggleHeading({ level: 1 }),
        h2: () => chain.toggleHeading({ level: 2 }),
        bullet: () => chain.toggleBulletList(),
        ordered: () => chain.toggleOrderedList(),
        task: () => chain.toggleTaskList(),
        quote: () => chain.toggleBlockquote(),
        code: () => chain.toggleCodeBlock(),
        table: () =>
          editor.isActive('table')
            ? chain.addRowAfter()
            : chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
        details: () => chain.setDetails(),
        rule: () => chain.setHorizontalRule(),
      };
      commands[d.format]?.().run();
      return;
    }
    if (action === 'new') {
      await newNote();
      return;
    }
    if (action === 'select') {
      await choose(d.id);
      return;
    }
    if (action === 'reset-scope') {
      action = 'filter';
      d.value = 'all';
    }
    if (action === 'filter' || action === 'tag') {
      await flush();
      menuVisible = false;
      $('.notes-shell').classList.remove('notes-menu-open');
      history = [];
      future = [];
      filter = action === 'tag' ? 'all' : d.value;
      tag = action === 'tag' ? d.tag : '';
      id = rows()[0]?.id || null;
      editor?.destroy();
      $('#notes-editor-pane').innerHTML = pane();
      updateList();
      mount();
      return;
    }
    if (action === 'back' || action === 'forward') {
      const source = action === 'back' ? history : future,
        target = action === 'back' ? future : history,
        next = source.pop();
      if (next) {
        target.push(id);
        await choose(next, false);
      }
      return;
    }
    if (action === 'toggle-tags') {
      menuVisible = !menuVisible;
      $('.notes-shell').classList.toggle('notes-menu-open', menuVisible);
      return;
    }
    if (action === 'browse' || action === 'focus') {
      await flush();
      hideList = action === 'focus' && !hideList;
      const shell = $('.notes-shell');
      if (!shell) return;
      shell.classList.toggle('hide-list', hideList);
      if (action === 'browse') shell.classList.remove('note-mobile-editor');
      const focus = shell.querySelector('[data-note-action=focus]');
      if (focus) {
        focus.title = hideList ? 'Показати список' : 'Зосереджений режим';
        focus.setAttribute('aria-label', focus.title);
        focus.setAttribute('aria-pressed', String(hideList));
      }
      if (action === 'browse')
        shell.querySelector('.note-list-row.selected')?.focus({ preventScroll: false });
      return;
    }
    if (action === 'info') {
      await flush();
      info = !info;
      element.setAttribute('aria-pressed', String(info));
      $('.note-editor-layout').classList.toggle('with-info', info);
      $('#note-info').hidden = !info;
      return;
    }
    if (action === 'outline') {
      [
        ...document.querySelectorAll(
          '.note-prose h1,.note-prose h2,.note-prose h3,.note-prose h4,.note-prose h5,.note-prose h6',
        ),
      ][Number(d.index)]?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (action === 'find') {
      findDialog();
      return;
    }
    if (action === 'menu') {
      menu();
      return;
    }
    if (action === 'duplicate') {
      const copy = structuredClone(draft || all().find((n) => n.id === id));
      copy.title += ' · копія';
      const source = id;
      closeModal(true);
      dirty = false;
      await newNote({ title: copy.title, content: copy.content, tags: copy.tags });
      const result = await api('copyNoteFiles', { source, id });
      ctx.setState(result);
      await choose(id, false);
      return;
    }
    await flush();
    const n = all().find((n) => n.id === id);
    if (action === 'share') {
      shareDialog();
      return;
    }
    if (action === 'pin') {
      await command({ type: 'pinNote', id, data: { pinned: !n.pinned } });
      await choose(id, false);
      return;
    }
    if (action === 'archive') {
      await command({
        type: 'save',
        table: 'notes',
        id,
        version: n.version,
        data: { archived: !n.archived },
      });
      filter = n.archived ? 'all' : 'archive';
      await choose(id, false);
      return;
    }
    if (action === 'trash') {
      await command({ type: 'remove', table: 'notes', id });
      closeModal(true);
      filter = 'trash';
      await choose(id, false);
      return;
    }
    if (action === 'restore') {
      await command({ type: 'restore', id: n.trashId });
      filter = 'all';
      await choose(id, false);
      return;
    }
    if (action === 'purge') {
      if (!window.confirm('Видалити нотатку з кошика назавжди?')) return;
      await command({ type: 'purgeNote', id: n.trashId });
      closeModal(true);
      id = null;
      editor?.destroy();
      $('#notes-editor-pane').innerHTML = pane();
      updateList();
      mount();
      return;
    }
    if (action === 'import') {
      const items = await api('importNote');
      for (const item of items) {
        let doc;
        const temp = createNoteEditor({
          element: document.createElement('div'),
          content: emptyNoteDoc(),
          editable: false,
        });
        try {
          doc = temp.markdown.parse(item.text);
          doc = normalizeNoteDoc(doc);
        } finally {
          temp.destroy();
        }
        await newNote({ title: item.title, content: doc });
      }
      return;
    }
    if (action === 'export') {
      await api('exportNote', { id, format: d.format, markdown: editor?.getMarkdown() });
      return;
    }
    if (action === 'print') {
      await api('printNote', id);
      return;
    }
    if (action === 'attachment') {
      const result = await api('attachNoteFile', id);
      if (result) {
        ctx.setState(result.snapshot);
        await choose(id, false);
      }
      return;
    }
    if (action === 'insert-image') {
      const a = n.attachments.find((a) => a.id === d.file);
      if (a && n.canEdit)
        editor
          .chain()
          .focus()
          .setImage({ src: 'crm-note-file:' + a.id, alt: a.name })
          .run();
      return;
    }
    if (action === 'save-file') {
      await api('saveNoteFile', { id, fileId: d.file });
      return;
    }
    if (action === 'detach-file') {
      await command({ type: 'noteAttachment', id, data: { removeId: d.file } });
      const doc = structuredClone(editor.getJSON());
      const remove = (n) => {
        if (n.content)
          n.content = n.content.filter(
            (x) => !(x.type === 'image' && x.attrs.src === 'crm-note-file:' + d.file),
          );
        (n.content || []).forEach(remove);
      };
      remove(doc);
      editor.commands.setContent(doc);
      draft.content = doc;
      dirty = true;
      await flush();
      await choose(id, false);
      return;
    }
    if (action === 'history') {
      const h = n.history[Number(d.index)];
      if (!h) return;
      showModal(
        'Попередня версія',
        `<p class="note-history-preview">${esc(noteText(h.content).slice(0, 8000))}</p>`,
        `${ctx.button('Закрити', 'close-modal')}${n.canEdit ? btn('Відновити цю версію', 'restore-history', `data-index="${d.index}"`, 'primary') : ''}`,
      );
      return;
    }
    if (action === 'restore-history') {
      const h = n.history[Number(d.index)];
      await command({
        type: 'save',
        table: 'notes',
        id,
        version: n.version,
        data: { title: h.title, content: h.content },
      });
      closeModal(true);
      await choose(id, false);
      return;
    }
    if (action === 'rename-tag') {
      showModal(
        'Перейменувати тег',
        `<form id="note-rename-tag"><div class="field"><label>Поточний тег</label><select name="old">${tags()
          .map(([t]) => `<option ${t === tag ? 'selected' : ''}>${esc(t)}</option>`)
          .join(
            '',
          )}</select></div><div class="field"><label>Нова назва</label><input name="next" required ></div></form>`,
        `${ctx.button('Скасувати', 'close-modal')}<button class="btn primary" form="note-rename-tag" type="submit">Перейменувати</button>`,
        'small',
      );
      $('#note-rename-tag').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target),
          old = f.get('old'),
          next = f.get('next').trim();
        if (!old || !next || !noteTags(emptyNoteDoc(), [next]).length) return;
        try {
          for (const n of state().notes.filter(
            (n) => n.canEdit && n.tags.some((t) => t === old || t.startsWith(old + '/')),
          )) {
            const content = structuredClone(n.content);
            const walk = (x) => {
              if (x.type === 'text')
                x.text = x.text.replace(/(?:^|\s)#[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*/gu, (match) => {
                  const hash = match.indexOf('#'),
                    value = match.slice(hash + 1);
                  return value === old || value.startsWith(old + '/')
                    ? match.slice(0, hash + 1) + next + value.slice(old.length)
                    : match;
                });
              (x.content || []).forEach(walk);
            };
            walk(content);
            await command({
              type: 'save',
              table: 'notes',
              id: n.id,
              version: n.version,
              data: {
                content,
                tags: n.tags.map((t) =>
                  t === old || t.startsWith(old + '/') ? next + t.slice(old.length) : t,
                ),
              },
            });
          }
          closeModal(true);
          tag = next;
          updateList();
          if (id) await choose(id, false);
        } catch (e) {
          ctx.dialogError(e);
        }
      });
      return;
    }
    if (action === 'link') {
      showModal(
        'Посилання',
        `<form id="note-link"><div class="field"><label>HTTPS-посилання або адреса пошти</label><input name="href" placeholder="https://"></div><div class="field"><label>Або інша нотатка</label><select name="note"><option value="">Оберіть нотатку</option>${state()
          .notes.filter((n) => n.id !== id)
          .map((n) => `<option value="${n.id}">${esc(n.title)}</option>`)
          .join('')}</select></div></form>`,
        `${ctx.button('Скасувати', 'close-modal')}<button class="btn primary" form="note-link" type="submit">Вставити</button>`,
        'small',
      );
      $('#note-link').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = new FormData(e.target),
          target = f.get('note'),
          href = target ? 'crm-note:' + target : f.get('href');
        if (!/^(https:\/\/|mailto:|crm-note:)/.test(href)) {
          toast('Укажіть HTTPS-посилання або оберіть нотатку.', true);
          return;
        }
        const label = target ? state().notes.find((n) => n.id === target).title : href;
        closeModal(true);
        if (editor.state.selection.empty)
          editor
            .chain()
            .focus()
            .insertContent({ type: 'text', text: label, marks: [{ type: 'link', attrs: { href } }] })
            .run();
        else editor.chain().focus().setLink({ href }).run();
      });
      return;
    }
    if (action === 'open-matter' || action === 'open-client') {
      await ctx.go(action === 'open-matter' ? 'matters' : 'clients', d.id);
      return;
    }
  }
  function clear() {
    menuVisible = false;
    info = false;
    hideTags = true;
    hideList = false;
    theme = 'white';
    history = [];
    future = [];
    sort = 'modified';
    clearTimeout(timer);
    editor?.destroy();
    editor = null;
    draft = null;
    dirty = false;
    id = null;
    actor = null;
    globalThis.noteImageCache.clear();
  }
  document.addEventListener(
    'click',
    (e) => {
      if (menuVisible && !e.target.closest('.notes-nav,[data-note-action=toggle-tags]')) {
        menuVisible = false;
        $('.notes-shell')?.classList.remove('notes-menu-open');
      }
      const link = e.target.closest('.note-prose a');
      if (link) {
        e.preventDefault();
        e.stopPropagation();
        openLink(link.getAttribute('href')).catch((error) => toast(error.message, true));
        return;
      }
      const el = e.target.closest('[data-note-action]');
      if (!el || el.disabled) return;
      e.preventDefault();
      const kind = el.dataset.noteAction,
        data = { ...el.dataset };
      actionQueue = actionQueue
        .then(() => action(kind, data, el))
        .catch((error) => {
          if ($('#dialog-error')) ctx.dialogError(error);
          else toast(error.message, true);
        });
    },
    true,
  );
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuVisible) {
      menuVisible = false;
      $('.notes-shell')?.classList.remove('notes-menu-open');
    }
    if (!$('.notes-shell') || e.target.closest('#overlay-root')) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'n') {
      e.preventDefault();
      newNote().catch((e) => toast(e.message, true));
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      findDialog();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      flush().catch((e) => toast(e.message, true));
    }
  });
  return {
    view,
    mount,
    flush,
    clear,
    hasDirty: () => dirty,
    setReadOnly: () => {
      clearTimeout(timer);
      editor?.setEditable(false);
      for (const el of document.querySelectorAll('#note-title,#note-tags')) el.readOnly = true;
    },
    unmount: () => {
      editor?.destroy();
      editor = null;
    },
    newNote,
    open: async (next) => {
      await choose(next);
    },
  };
}
