import { MATTER_NOTES_MAX } from '../src/matter-working-notes.mjs';

export function createMatterNotes({ state, command, refresh, esc, api, delay = 800 }) {
  const drafts = new Map();
  let epoch = 0;
  const invoke = api;
  const key = (id) => state()?.actor.id + ':' + id,
    find = (id) => state()?.matters.find((m) => m.id === id);
  const entry = (m) => {
    const id = key(m.id);
    let d = drafts.get(id);
    if (!d) {
      d = {
        id: m.id,
        text: m.workingNotes || '',
        base: m.workingNotes || '',
        version: m.version,
        timer: null,
        busy: null,
        error: '',
        conflict: null,
        localSaved: null,
        storageJobs: new Set(),
        loading: false,
        loaded: false,
        recovered: false,
      };
      drafts.set(id, d);
    }
    if (d.text === d.base && !d.busy && !d.conflict && !d.loading) {
      d.text = d.base = m.workingNotes || '';
      d.version = m.version;
    }
    return d;
  };
  const dirty = (d) => d.text !== d.base;
  const writable = (m) => m?.canEdit;
  const status = (d) =>
    d.conflict
      ? 'Є інше оновлення'
      : d.busy
        ? 'Зберігаємо…'
        : d.error
          ? 'Є незбережені зміни'
          : dirty(d)
            ? d.localSaved === d.text
              ? 'Чернетка у вкладці'
              : 'Зберігаємо чернетку…'
            : 'Збережено';
  function details(d) {
    return d.conflict
      ? `<div class="matter-notes-conflict" role="alert"><p>Інший учасник змінив ці нотатки. Ваш текст збережено у чернетці цієї вкладки.</p><details><summary>Переглянути спільний текст</summary><pre>${esc(d.conflict.text)}</pre></details><div class="actions"><button type="button" class="btn" data-matter-notes="use-remote">Прийняти оновлення</button><button type="button" class="btn primary" data-matter-notes="keep-local">Зберегти мій текст</button></div></div>`
      : d.error
        ? `<div class="matter-notes-error" role="alert">${esc(d.error)} <button type="button" class="btn link" data-matter-notes="retry">Повторити збереження</button></div>`
        : d.recovered
          ? '<p class="matter-notes-recovered small muted" role="status">Відновлено чернетку цієї вкладки.</p>'
          : '';
  }
  function paint(d) {
    const host = document.querySelector('.matter-notes-panel');
    if (!host || host.dataset.id !== d.id) return;
    host.querySelector('[data-matter-notes-status]').textContent =
      dirty(d) || d.busy || d.error ? status(d) : writable(find(d.id)) ? 'Збережено' : 'Лише перегляд';
    host.querySelector('[data-matter-notes-feedback]').innerHTML = details(d);
    const input = host.querySelector('textarea');
    if (input) input.readOnly = !writable(find(d.id));
  }
  function panel(m) {
    const d = entry(m);
    return `<section class="panel matter-notes-panel" data-id="${esc(m.id)}" aria-label="Нотатки справи"><div class="panel-title"><h3>Нотатки</h3><span class="small muted" data-matter-notes-status role="status">${dirty(d) ? status(d) : writable(m) ? 'Збережено' : 'Лише перегляд'}</span></div><textarea id="matter-working-notes" aria-label="Робочі нотатки справи" maxlength="${MATTER_NOTES_MAX}" spellcheck="true" placeholder="Пишіть нотатки, план і пункти для роботи…" ${writable(m) ? '' : 'readonly'}>${esc(d.text)}</textarea><div data-matter-notes-feedback>${details(d)}</div></section>`;
  }
  async function checkpoint(d) {
    if (d.localSaved === d.text) return true;
    const text = d.text,
      started = epoch;
    // Send immediately so a subsequent lock cannot strand a renderer-only debounce.
    const operation = invoke('matterDraftSave', { id: d.id, text, base: d.base, version: d.version });
    d.storageJobs.add(operation);
    try {
      await operation;
      if (started !== epoch) return false;
      d.localSaved = text;
      return true;
    } catch (e) {
      if (started === epoch) {
        d.error = 'Не вдалося зберегти локальну чернетку. ' + e.message;
        paint(d);
      }
      return false;
    } finally {
      d.storageJobs.delete(operation);
      if (started === epoch) paint(d);
    }
  }
  async function discardCheckpoint(d, text = d.text) {
    try {
      await invoke('matterDraftRemove', { id: d.id, text });
      if (d.localSaved === text) d.localSaved = null;
    } catch {}
  }
  async function recover(d) {
    if (d.loading || d.loaded) return;
    d.loading = true;
    const started = epoch;
    try {
      const stored = await invoke('matterDraftRead', { id: d.id });
      if (started !== epoch || !stored) return;
      const m = find(d.id);
      if (!m) return;
      if (stored.text === (m.workingNotes || '')) {
        await discardCheckpoint(d, stored.text);
        return;
      }
      if (dirty(d) || d.busy) return;
      d.text = stored.text;
      d.base = stored.base;
      d.version = stored.version;
      d.localSaved = stored.text;
      d.recovered = true;
      if ((m.workingNotes || '') !== d.base)
        d.conflict = { text: m.workingNotes || '', version: m.version };
      const input = document.querySelector(
        '.matter-notes-panel[data-id="' + CSS.escape(d.id) + '"] textarea',
      );
      if (input) input.value = d.text;
      if (writable(m) && !d.conflict) d.timer = setTimeout(() => void save(d), delay);
    } catch (e) {
      if (started === epoch) d.error = 'Не вдалося прочитати локальну чернетку. ' + e.message;
    } finally {
      d.loading = false;
      d.loaded = true;
      if (started === epoch) paint(d);
    }
  }
  async function save(d) {
    clearTimeout(d.timer);
    d.timer = null;
    if (d.busy) {
      await d.busy;
      return dirty(d) && !d.conflict ? save(d) : !dirty(d);
    }
    if (!dirty(d)) return true;
    const safe = await checkpoint(d),
      m = find(d.id);
    if (!writable(m)) {
      paint(d);
      return safe;
    }
    if (d.conflict) {
      paint(d);
      return false;
    }
    if ((m.workingNotes || '') !== d.base) {
      d.conflict = { text: m.workingNotes || '', version: m.version };
      paint(d);
      return false;
    }
    d.version = m.version;
    const text = d.text,
      started = epoch;
    d.error = '';
    const operation = (async () => {
      try {
        await command({
          type: 'save',
          table: 'matters',
          id: d.id,
          version: d.version,
          data: { workingNotes: text },
        });
        if (started !== epoch) return false;
        d.base = text;
        d.version = find(d.id)?.version ?? d.version;
        d.recovered = false;
        await discardCheckpoint(d, text);
        return true;
      } catch (error) {
        if (started !== epoch) return false;
        d.error = error.message;
        if (error.code === 'VERSION') {
          try {
            await refresh();
            if (started !== epoch) return false;
            const latest = find(d.id);
            if (latest && writable(latest)) {
              if ((latest.workingNotes || '') === d.base) {
                d.version = latest.version;
                d.error = 'Справа оновилася. Чернетка залишилася у вкладці. Повторіть збереження.';
              } else {
                d.conflict = { text: latest.workingNotes || '', version: latest.version };
                d.error = '';
              }
            }
          } catch {}
        }
        return false;
      }
    })();
    d.busy = operation;
    paint(d);
    const saved = await operation;
    if (started !== epoch) return false;
    d.busy = null;
    paint(d);
    if (saved && dirty(d) && !d.conflict) d.timer = setTimeout(() => void save(d), delay);
    return saved && !dirty(d);
  }
  function wire() {
    const host = document.querySelector('.matter-notes-panel');
    if (!host || host.dataset.wired) return;
    host.dataset.wired = 'true';
    const m = find(host.dataset.id);
    if (!m) return;
    const d = entry(m),
      input = host.querySelector('#matter-working-notes');
    void recover(d);
    input.addEventListener('input', () => {
      if (!writable(find(d.id))) return;
      d.text = input.value;
      d.error = '';
      d.recovered = false;
      clearTimeout(d.timer);
      void checkpoint(d);
      if (!d.conflict) d.timer = setTimeout(() => void save(d), delay);
      paint(d);
    });
    input.addEventListener('keydown', (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void save(d);
      }
    });
    host.addEventListener('click', (event) => {
      const action = event.target.closest('[data-matter-notes]')?.dataset.matterNotes;
      if (!action || !writable(find(d.id))) return;
      if (action === 'retry') void save(d);
      if (action === 'use-remote' && d.conflict) {
        const old = d.text;
        d.text = d.base = d.conflict.text;
        d.version = d.conflict.version;
        d.conflict = null;
        d.error = '';
        d.recovered = false;
        input.value = d.text;
        void discardCheckpoint(d, old);
        paint(d);
      }
      if (action === 'keep-local' && d.conflict) {
        d.base = d.conflict.text;
        d.version = d.conflict.version;
        d.conflict = null;
        d.error = '';
        d.localSaved = null;
        void save(d);
      }
    });
  }
  async function flush() {
    for (const d of drafts.values())
      if (dirty(d) || d.busy) {
        const saved = await save(d);
        if (!saved && d.localSaved !== d.text && !(await checkpoint(d))) return false;
      }
    return true;
  }
  return {
    panel,
    wire,
    flush,
    setReadOnly: () => {
      for (const d of drafts.values())
        if (dirty(d)) {
          clearTimeout(d.timer);
          void checkpoint(d);
        }
      const host = document.querySelector('.matter-notes-panel');
      if (!host) return;
      host.querySelector('textarea').readOnly = true;
      for (const b of host.querySelectorAll('[data-matter-notes]')) b.disabled = true;
      const d = drafts.get(key(host.dataset.id));
      if (d) paint(d);
    },
    hasDirty: () => [...drafts.values()].some((d) => dirty(d) || !!d.busy),
    hasConflict: () => [...drafts.values()].some((d) => !!d.conflict),
    reset: () => {
      epoch++;
      for (const d of drafts.values()) clearTimeout(d.timer);
      drafts.clear();
    },
  };
}
