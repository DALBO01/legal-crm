import { roadmapEntries, actionSuggestions } from '../src/matter-roadmap.mjs';
import { CRIMINAL_STAGES } from '../src/core.mjs';
export function stageOptionsHTML(m, stages, esc) {
  const all = [...new Set([...stages, m.stage].filter(Boolean))],
    options = (values) =>
      values
        .map((v) => `<option value="${esc(v)}" ${v === m.stage ? 'selected' : ''}>${esc(v)}</option>`)
        .join('');
  if (!/криміналь/iu.test(m.area || ''))
    return options(all.filter((stage) => !CRIMINAL_STAGES.includes(stage) || stage === m.stage));
  const criminal = all.filter((v) => CRIMINAL_STAGES.includes(v)),
    other = all.filter((v) => !CRIMINAL_STAGES.includes(v));
  return (
    (criminal.length
      ? `<optgroup label="Кримінальне провадження">${options(criminal)}</optgroup>`
      : '') +
    (other.length ? `<optgroup label="Загальні та власні стадії">${options(other)}</optgroup>` : '')
  );
}
export function sortedRoadmapEntries(entries, order = 'newest') {
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Kyiv',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return entries
    .map((entry, index) => {
      const parts = entry.recordedAt ? day.formatToParts(new Date(entry.recordedAt)) : null;
      return {
        entry,
        index,
        date:
          entry.occurredOn ||
          (parts
            ? ['year', 'month', 'day'].map((key) => parts.find((p) => p.type === key).value).join('-')
            : ''),
      };
    })
    .sort((a, b) => (a.date.localeCompare(b.date) || a.index - b.index) * (order === 'oldest' ? 1 : -1))
    .map((row) => row.entry);
}
export function matchingActionSuggestions(m, value = '', limit = 8) {
  const normalize = (text) =>
      String(text || '')
        .normalize('NFKC')
        .toLocaleLowerCase('uk-UA')
        .replace(/[’ʼ`]/gu, "'")
        .trim(),
    query = normalize(value);
  return actionSuggestions(m)
    .filter((title) => !query || normalize(title).includes(query))
    .slice(0, limit);
}
// This component stays inside the case card. Drafts survive local re-renders and
// case navigation, and are discarded when the workspace is locked or switched.
export function createRoadmapUI({
  state,
  command,
  esc,
  icon,
  button,
  render,
  toast,
  userName,
  today,
  refresh = async () => {},
}) {
  const views = new Map(),
    find = (id) => state()?.matters.find((m) => m.id === id),
    view = (m, expandedByDefault = false) => {
      const key = state().actor.id + ':' + m.id;
      if (!views.has(key))
        views.set(key, {
          expanded: expandedByDefault,
          corrections: false,
          order: 'newest',
          draft: null,
          pending: null,
          error: '',
          busy: false,
        });
      return views.get(key);
    };
  const signature = (e) =>
    e ? JSON.stringify([e.title, e.occurredOn, e.note || '', e.voidedAt || null]) : null;
  const date = (value) =>
    value
      ? new Date(value.length === 10 ? value + 'T12:00:00' : value).toLocaleDateString('uk-UA', {
          day: 'numeric',
          month: 'short',
        })
      : '';
  const attrs = (m, e) => `data-id="${esc(m.id)}" data-entry="${esc(e.id)}"`;
  function entryHTML(m, e, v) {
    const stages = roadmapEntries(m).filter((x) => x.type === 'stage' && !x.voidedAt),
      isStage = e.type === 'stage',
      current = isStage && !e.voidedAt && stages.at(-1)?.id === e.id,
      canCorrect =
        m.canEdit && !e.voidedAt && e.id !== 'legacy-baseline' && (!isStage || stages.length > 1),
      when = isStage
        ? e.recordedAt
          ? 'Відмічено ' + date(e.recordedAt)
          : 'Дату не зафіксовано'
        : date(e.occurredOn);
    return `<li class="roadmap-entry${isStage ? ' is-stage' : ' is-action'}${current ? ' is-current' : ''}${e.voidedAt ? ' is-voided' : ''}" data-roadmap-entry="${esc(e.id)}"><span class="roadmap-marker" aria-hidden="true">${e.voidedAt ? icon('close') : isStage ? '<span></span>' : icon('check')}</span><div class="roadmap-entry-main"><div class="roadmap-entry-title" title="${esc(e.title)}">${esc(e.title)}</div><div class="roadmap-entry-meta"><span>${isStage ? (current ? 'Поточний етап' : 'Етап') : 'Дія / подія'}</span><span>${esc(when)}</span>${e.voidedAt ? '<span>Виправлено</span>' : ''}</div>${v.expanded && e.actorId ? `<div class="roadmap-recorded">Вніс ${esc(userName(e.actorId))}${e.voidedAt ? ' · виправив ' + esc(userName(e.voidedBy)) : ''}</div>` : ''}${e.note ? `<details class="roadmap-note"><summary>Коментар</summary><p>${esc(e.note)}</p></details>` : ''}</div><div class="roadmap-entry-actions">${canCorrect ? (!isStage ? button(icon('edit'), 'roadmap-edit', `${attrs(m, e)} title="Виправити дію" aria-label="Виправити дію"`, 'roadmap-icon') : '') + button(icon('close'), 'roadmap-retract', `${attrs(m, e)} title="Скасувати помилкову відмітку" aria-label="Скасувати помилкову відмітку"`, 'roadmap-icon') : ''}</div>${v.pending?.entryId === e.id ? `<div class="roadmap-inline-confirm"><span>${isStage && current ? 'Повернути попередній етап «' + esc(stages.at(-2)?.title || '') + '»?' : 'Скасувати цю помилкову відмітку?'}</span><div>${button('Залишити', 'roadmap-keep', `data-id="${m.id}"`, 'link')}${button('Скасувати відмітку', 'roadmap-confirm-retract', attrs(m, e), 'link danger')}</div></div>` : ''}</li>`;
  }
  function composer(m, v) {
    const draft = v.draft;
    if (!draft) return '';
    return `<form id="roadmap-action-form" class="roadmap-action-form" data-id="${m.id}" aria-label="${draft.entryId ? 'Виправити дію' : 'Додати дію'}"><label class="sr-only" for="roadmap-action-title">Що зроблено або відбулося</label><div class="roadmap-title-field"><input id="roadmap-action-title" name="title" required maxlength="240" placeholder="Що зроблено або відбулося" value="${esc(draft.title)}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="roadmap-suggestions" aria-expanded="false"><div id="roadmap-suggestions" class="roadmap-suggestions" role="listbox" aria-label="Підказки дій" hidden></div></div><details class="roadmap-composer-note" ${draft.note ? 'open' : ''}><summary>Коментар</summary><textarea id="roadmap-action-note" name="note" rows="2" maxlength="2000" aria-label="Коментар до дії">${esc(draft.note)}</textarea></details><div class="roadmap-compose-footer"><label class="sr-only" for="roadmap-action-date">Дата дії або події</label><input id="roadmap-action-date" type="date" name="occurredOn" required max="${today()}" value="${esc(draft.occurredOn)}" title="Дата дії або події"><span></span>${button('Скасувати', 'roadmap-cancel', `data-id="${m.id}"`, 'link')}${draft.conflicted ? button('Додати як нову', 'roadmap-as-new', `data-id="${m.id}"`, 'primary') : ''}<button type="submit" class="btn primary" ${v.busy || draft.conflicted ? 'disabled' : ''}>${draft.entryId ? 'Зберегти' : 'Додати'}</button></div></form>`;
  }
  function panel(m, { expandedByDefault = false } = {}) {
    const v = view(m, expandedByDefault),
      entries = roadmapEntries(m),
      active = entries.filter((e) => !e.voidedAt),
      ordered = sortedRoadmapEntries(v.expanded && v.corrections ? entries : active, v.order),
      visible = v.expanded ? ordered : ordered.slice(0, 2),
      voidCount = entries.length - active.length;
    return `<section class="panel matter-roadmap${v.expanded ? ' is-expanded' : ''}" aria-label="Дорожня карта справи"><div class="panel-title roadmap-header"><h3>Хід справи</h3><div class="roadmap-header-actions"><select id="roadmap-order" data-id="${esc(m.id)}" aria-label="Порядок історії справи"><option value="newest" ${v.order === 'newest' ? 'selected' : ''}>Від нових</option><option value="oldest" ${v.order === 'oldest' ? 'selected' : ''}>Від початку</option></select>${m.canEdit ? button(icon('plus') + 'Дія', 'roadmap-add', `data-id="${m.id}"`, 'link roadmap-add') : ''}</div></div>${composer(m, v)}${v.error ? `<div class="roadmap-form-error" role="alert">${esc(v.error)}</div>` : ''}<ol id="roadmap-trail" class="roadmap-trail">${visible.map((e) => entryHTML(m, e, v)).join('')}</ol><div class="roadmap-footer">${button(icon(v.expanded ? 'down' : 'chevron') + (v.expanded ? 'Згорнути' : 'Увесь хід'), 'roadmap-history', `data-id="${m.id}" aria-expanded="${v.expanded}" aria-controls="roadmap-trail"`, 'link roadmap-expand')}${v.expanded && voidCount ? button((v.corrections ? 'Сховати виправлення' : 'Виправлення') + ' · ' + voidCount, 'roadmap-corrections', `data-id="${m.id}"`, 'link') : ''}</div></section>`;
  }

  function wireSuggestions(form, m, v) {
    const input = form.elements.title,
      menu = form.querySelector('#roadmap-suggestions');
    if (!input?.addEventListener || !menu?.replaceChildren) return;
    let choices = [],
      active = -1;
    const close = () => {
      menu.hidden = true;
      active = -1;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
    };
    const highlight = (index) => {
      active = index;
      for (const [i, option] of [...menu.children].entries()) {
        option.setAttribute('aria-selected', String(i === active));
        if (i === active) input.setAttribute('aria-activedescendant', option.id);
      }
      if (active < 0) input.removeAttribute('aria-activedescendant');
    };
    const show = () => {
      if (v.busy || input.disabled) {
        close();
        return;
      }
      choices = matchingActionSuggestions(m, input.value);
      active = -1;
      menu.innerHTML = choices
        .map(
          (title, i) =>
            '<div id="roadmap-suggestion-' +
            i +
            '" class="roadmap-suggestion" role="option" aria-selected="false" data-index="' +
            i +
            '">' +
            esc(title) +
            '</div>',
        )
        .join('');
      menu.hidden = !choices.length;
      input.setAttribute('aria-expanded', String(!!choices.length));
      input.removeAttribute('aria-activedescendant');
      if (choices.length) {
        const box = input.getBoundingClientRect(),
          below = window.innerHeight - box.bottom,
          above = box.top,
          opensAbove = below < 140 && above > below;
        menu.classList.toggle('opens-above', opensAbove);
        menu.style.maxHeight = Math.min(200, Math.max(80, (opensAbove ? above : below) - 16)) + 'px';
      }
    };
    const choose = (index) => {
      if (v.busy || input.disabled || !choices[index]) return;
      input.value = choices[index];
      input.dispatchEvent(new Event('input', { bubbles: true }));
      close();
    };
    input.addEventListener('focus', show);
    input.addEventListener('input', show);
    input.addEventListener('blur', close);
    input.addEventListener('keydown', (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
        if (menu.hidden) show();
        if (!choices.length) return;
        event.preventDefault();
        highlight(
          event.key === 'ArrowDown'
            ? (active + 1) % choices.length
            : active < 0
              ? choices.length - 1
              : (active - 1 + choices.length) % choices.length,
        );
        menu.children[active]?.scrollIntoView({ block: 'nearest' });
      } else if (event.key === 'Enter' && !menu.hidden && active >= 0) {
        event.preventDefault();
        choose(active);
      } else if (event.key === 'Escape' && !menu.hidden) {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === 'Tab') close();
    });
    menu.addEventListener('pointerdown', (event) => {
      if (event.target.closest('[role=option]')) event.preventDefault();
    });
    menu.addEventListener('pointermove', (event) => {
      const option = event.target.closest('[role=option]');
      if (option) highlight(Number(option.dataset.index));
    });
    menu.addEventListener('click', (event) => {
      const option = event.target.closest('[role=option]');
      if (option) choose(Number(option.dataset.index));
    });
    form.addEventListener('submit', close);
  }
  function wire() {
    const order = document.getElementById('roadmap-order');
    if (order && !order.dataset.wired) {
      order.dataset.wired = 'true';
      order.addEventListener('change', () => {
        const m = find(order.dataset.id);
        if (m && ['oldest', 'newest'].includes(order.value)) {
          view(m).order = order.value;
          render();
          document.getElementById('roadmap-order')?.focus({ preventScroll: true });
        }
      });
    }
    const form = document.getElementById('roadmap-action-form');
    if (!form || form.dataset.wired) return;
    form.dataset.wired = 'true';
    const m = find(form.dataset.id);
    if (!m) return;
    const v = view(m);
    if (v.busy || !m.canEdit) for (const control of form.elements) control.disabled = true;
    wireSuggestions(form, m, v);
    const capture = () => {
      if (!v.draft || v.busy) return;
      for (const key of ['title', 'occurredOn', 'note']) v.draft[key] = form.elements[key].value;
    };
    form.addEventListener('input', capture);
    form.addEventListener('change', capture);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (v.busy || !v.draft || v.draft.conflicted || !m.canEdit) return;
      capture();
      v.busy = true;
      v.error = '';
      const draft = v.draft,
        submit = form.querySelector('button[type=submit]');
      submit.disabled = true;
      for (const control of form.elements) control.disabled = true;
      try {
        await command({
          type: 'addMatterAction',
          id: m.id,
          version: draft.version,
          data: {
            title: draft.title,
            occurredOn: draft.occurredOn,
            note: draft.note,
            ...(draft.entryId ? { replacesId: draft.entryId } : {}),
          },
        });
        v.draft = null;
        toast(draft.entryId ? 'Відмітку виправлено.' : 'Дію додано.');
      } catch (error) {
        v.error = error.message;
        if (error.code === 'VERSION') {
          try {
            await refresh();
            const latest = find(m.id),
              current = draft.entryId
                ? roadmapEntries(latest).find((e) => e.id === draft.entryId)
                : null;
            if (
              latest?.canEdit &&
              (!draft.entryId ||
                (current && !current.voidedAt && signature(current) === draft.entrySignature))
            ) {
              draft.version = latest.version;
              v.error = 'Справа оновилася. Ваш текст збережено. Натисніть збереження ще раз.';
            } else if (latest?.canEdit) {
              draft.conflicted = true;
              v.error =
                'Цю відмітку вже виправив інший учасник. Ваш текст збережено — його можна додати як нову дію.';
            }
          } catch {}
        }
      } finally {
        v.busy = false;
        render();
      }
    });
  }
  async function handle(action, data) {
    if (!action.startsWith('roadmap-')) return false;
    const m = find(data.id);
    if (!m) return true;
    const v = view(m);
    if (action === 'roadmap-history') {
      v.expanded = !v.expanded;
      if (!v.expanded) v.corrections = false;
      render();
      return true;
    }
    if (action === 'roadmap-corrections') {
      v.expanded = true;
      v.corrections = !v.corrections;
      render();
      return true;
    }
    if (!m.canEdit || v.busy) return true;
    if (action === 'roadmap-as-new') {
      if (v.draft) {
        delete v.draft.entryId;
        delete v.draft.entrySignature;
        delete v.draft.conflicted;
        v.draft.version = m.version;
        v.error = '';
        render();
      }
      return true;
    }
    if (action === 'roadmap-cancel') {
      v.draft = null;
      v.error = '';
      render();
      return true;
    }
    if (action === 'roadmap-add' || action === 'roadmap-edit') {
      const e = data.entry ? roadmapEntries(m).find((e) => e.id === data.entry) : null;
      if (data.entry && (!e || e.type !== 'action' || e.voidedAt)) return true;
      if (!v.draft || action === 'roadmap-edit')
        v.draft = {
          title: e?.title || '',
          occurredOn: e?.occurredOn || today(),
          note: e?.note || '',
          version: m.version,
          ...(e ? { entryId: e.id, entrySignature: signature(e) } : {}),
        };
      v.pending = null;
      v.error = '';
      render();
      document.getElementById('roadmap-action-form')?.scrollIntoView({ block: 'nearest' });
      document.getElementById('roadmap-action-title')?.focus({ preventScroll: true });
      return true;
    }
    if (action === 'roadmap-keep') {
      v.pending = null;
      render();
      return true;
    }
    if (action === 'roadmap-retract') {
      v.pending = { entryId: data.entry, version: m.version };
      v.error = '';
      render();
      return true;
    }
    if (action === 'roadmap-confirm-retract') {
      if (v.pending?.entryId !== data.entry) return true;
      v.busy = true;
      try {
        await command({
          type: 'retractMatterEntry',
          id: m.id,
          version: v.pending.version,
          data: { entryId: data.entry },
        });
        v.pending = null;
        toast('Помилкову відмітку скасовано.');
      } catch (error) {
        v.error = error.message;
      } finally {
        v.busy = false;
        render();
      }
      return true;
    }
    return true;
  }
  return { panel, wire, handle, reset: () => views.clear() };
}
