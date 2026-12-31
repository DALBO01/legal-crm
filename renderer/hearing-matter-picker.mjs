const normalized = (x) =>
  String(x || '')
    .normalize('NFKC')
    .toLocaleLowerCase('uk')
    .replace(/\s+/g, ' ')
    .trim();
const permitted = (m, options) => m.canWrite !== false && (!options.financial || m.canFinance === true);
export function hearingMatterMatches(state, query = '', options = {}) {
  const words = normalized(query).split(' ').filter(Boolean),
    frequency = new Map();
  const records = state[options.context || 'hearings'] || [];
  for (const r of records) {
    const f = frequency.get(r.matterId) || { count: 0, last: 0 };
    f.count++;
    f.last = Math.max(f.last, Date.parse(r.start || r.updatedAt || r.createdAt || r.date) || 0);
    frequency.set(r.matterId, f);
  }
  return state.matters
    .filter(
      (m) =>
        permitted(m, options) &&
        words.every((w) =>
          normalized(
            [
              m.number,
              m.courtNumber,
              m.criminalProceedingNumber,
              m.title,
              m.court,
              ...(m.courtLinks || []).flatMap((x) => [
                x.courtNumber,
                x.court,
                x.courtProceeding,
                x.judge,
              ]),
              ...m.clientIds.map((id) => state.clients.find((c) => c.id === id)?.name),
            ].join(' '),
          ).includes(w),
        ),
    )
    .sort(
      (a, b) =>
        Number(a.status === 'Закрита') - Number(b.status === 'Закрита') ||
        (frequency.get(b.id)?.count || 0) - (frequency.get(a.id)?.count || 0) ||
        (frequency.get(b.id)?.last || 0) - (frequency.get(a.id)?.last || 0) ||
        String(b.createdAt || '').localeCompare(String(a.createdAt || '')),
    );
}
export function hearingMatterPicker(state, id, esc, options = {}) {
  const required = options.required !== false,
    m = state.matters.find((m) => m.id === id && permitted(m, options));
  return `<div class="field full hearing-matter-picker"><label for="hearing-matter-search">${esc(options.label || 'Справа' + (required ? ' *' : ''))}</label><div class="matter-picker-input"><input id="hearing-matter-search" type="text" role="combobox" aria-expanded="false" aria-controls="hearing-matter-results" aria-autocomplete="list" autocomplete="off" placeholder="Клієнт, назва, судовий номер або КП" value="${esc(m ? m.number + ' · ' + m.title : '')}">${!required ? '<button type="button" class="matter-picker-clear" title="Прибрати прив’язку до справи" aria-label="Прибрати прив’язку до справи" data-matter-clear>×</button>' : ''}</div><select id="field-matterId" name="matterId" hidden aria-hidden="true" tabindex="-1"><option value=""></option>${state.matters
    .filter((m) => permitted(m, options))
    .map((m) => `<option value="${esc(m.id)}" ${m.id === id ? 'selected' : ''}>${esc(m.title)}</option>`)
    .join(
      '',
    )}</select><div id="hearing-matter-results" class="hearing-matter-results" role="listbox" hidden></div><div id="hearing-repeat-hint" class="hearing-repeat-hint" hidden></div></div>`;
}
export function wireHearingMatterPicker(form, state, esc, options = {}) {
  const input = form.querySelector('#hearing-matter-search'),
    select = form.elements.matterId,
    list = form.querySelector('#hearing-matter-results'),
    hint = form.querySelector('#hearing-repeat-hint');
  if (!input || !select || !list) return;
  let matches = [],
    active = -1,
    chosen = select.value;
  const title = (id) => {
    const m = state.matters.find((m) => m.id === id);
    return m ? m.number + ' · ' + m.title : '';
  };
  const court = form.elements.court,
    initialMatter = state.matters.find((m) => m.id === chosen);
  if (court && !court.value && initialMatter?.court) court.value = initialMatter.court;
  let autoCourt = court && initialMatter && court.value === initialMatter.court ? court.value : '';
  const defaultCourt = (m) => {
    if (court && (!court.value || court.value === autoCourt)) {
      court.value = m.court || '';
      autoCourt = court.value;
      court.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };
  const close = () => {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const repeatHint = () => {
    if (options.repeat === false) {
      hint.hidden = true;
      return;
    }
    const last = (state.hearings || [])
      .filter((h) => h.matterId === chosen)
      .sort((a, b) => String(b.start).localeCompare(String(a.start)))[0];
    hint.hidden = !last;
    hint.innerHTML = last
      ? '<span>Останнє засідання</span><button type="button" class="btn link" data-repeat-hearing>Підставити суд і адвоката</button>'
      : '';
    hint.querySelector('button')?.addEventListener('click', () => {
      for (const key of ['court', 'advocateId', 'location'])
        if (form.elements[key] && last[key]) {
          const field = form.elements[key];
          if (field.tagName === 'SELECT' && ![...field.options].some((o) => o.value === last[key]))
            continue;
          field.value = last[key];
          field.dispatchEvent(new Event('change', { bubbles: true }));
        }
    });
  };
  const clear = () => {
    chosen = '';
    select.value = '';
    input.value = '';
    input.setCustomValidity('');
    select.dispatchEvent(new Event('change', { bubbles: true }));
    hint.hidden = true;
    close();
  };
  const choose = (id) => {
    const m = state.matters.find((m) => m.id === id && permitted(m, options));
    if (!m) return;
    chosen = id;
    select.value = id;
    input.value = title(id);
    input.setCustomValidity('');
    defaultCourt(m);
    select.dispatchEvent(new Event('change', { bubbles: true }));
    repeatHint();
    close();
  };
  const show = () => {
    const query = input.value === title(chosen) ? '' : input.value;
    matches = hearingMatterMatches(state, query, options).slice(0, 6);
    active = -1;
    list.innerHTML =
      `<div class="hearing-matter-caption">${query ? 'Результати пошуку' : 'Часті та останні справи'}</div>` +
      matches
        .map(
          (m, i) =>
            `<button type="button" role="option" aria-selected="false" id="hearing-option-${i}" data-hearing-matter="${esc(m.id)}"><strong>${esc(m.number)} · ${esc(m.title)}</strong>${m.criminalProceedingNumber ? `<small>КП № ${esc(m.criminalProceedingNumber)}</small>` : ''}${m.courtNumber ? `<small>Судова справа № ${esc(m.courtNumber)}</small>` : ''}<small>${esc(
              m.clientIds
                .map((id) => state.clients.find((c) => c.id === id)?.name)
                .filter(Boolean)
                .join(' · '),
            )}</small></button>`,
        )
        .join('') +
      (!matches.length ? '<div class="hearing-matter-caption">Справ не знайдено</div>' : '');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    for (const button of list.querySelectorAll('[data-hearing-matter]'))
      button.addEventListener('click', () => choose(button.dataset.hearingMatter));
  };
  input.addEventListener('focus', show);
  input.addEventListener('input', () => {
    select.value = '';
    input.setCustomValidity('');
    hint.hidden = true;
    show();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      input.value = title(chosen);
      select.value = chosen;
      repeatHint();
      close();
      return;
    }
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if (list.hidden) show();
      if (!matches.length) return;
      active =
        active < 0
          ? e.key === 'ArrowDown'
            ? 0
            : matches.length - 1
          : (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      list
        .querySelectorAll('[role=option]')
        .forEach((b, i) => b.setAttribute('aria-selected', String(i === active)));
      input.setAttribute('aria-activedescendant', 'hearing-option-' + active);
    }
    if (e.key === 'Enter' && !list.hidden) {
      e.preventDefault();
      if (active >= 0) choose(matches[active].id);
      else if (matches.length === 1) choose(matches[0].id);
    }
  });
  input.addEventListener('blur', () => setTimeout(close, 160));
  select.addEventListener('change', () => {
    chosen = select.value;
    input.value = title(chosen);
    repeatHint();
  });
  form.querySelector('[data-matter-clear]')?.addEventListener('click', clear);
  form.addEventListener('submit', (e) => {
    if (!select.value && (options.required !== false || input.value.trim())) {
      e.preventDefault();
      e.stopImmediatePropagation();
      input.setCustomValidity(
        'Оберіть справу з результатів пошуку' +
          (options.required === false ? ' або приберіть прив’язку.' : '.'),
      );
      input.focus();
      input.reportValidity();
    }
  });
  repeatHint();
}
