import {
  courtLinks,
  COURT_STAGES,
  COURT_FIELDS,
  dsaStage,
  instanceOf,
  trackKey,
} from '../src/court-links.mjs';
import { courtParties, likelyParty, canBeClient } from '../src/court-parties.mjs';
import { courtNumberKey, courtKey } from '../src/court-match.mjs';
const stages = [['', 'Етап не вибрано'], ...COURT_STAGES.map((x) => [x, x])];
const keys = (link) => Object.fromEntries(COURT_FIELDS.map((k) => [k, link[k] || '']));
const day = (x) => x?.split('-').reverse().join('.') || '';
const normalize = (x) =>
  String(x || '')
    .trim()
    .toLocaleLowerCase('uk');
export const searchCourts = (m) =>
  courtLinks(m)
    .flatMap((x) => COURT_FIELDS.map((k) => x[k] || ''))
    .join(' ');
export const hearingLink = (m, e) =>
  m &&
  courtLinks(m).find(
    (x) =>
      (!e.courtNumber || courtNumberKey(x.courtNumber) === courtNumberKey(e.courtNumber)) &&
      (!e.court || courtKey(e.court) === courtKey(x.court)),
  );

export function createCourtDesk({
  state,
  esc,
  button,
  ib,
  icon,
  showModal,
  closeModal,
  openEditor,
  inputField,
  selectField,
  textareaField,
  toast,
}) {
  const facts = (id) => state()?.courtFacts?.[id];
  const auto = (id, index) => facts(id)?.details?.find((x) => x.index === index);
  function source(id, index) {
    const a = auto(id, index);
    if (!a?.fields.length) return '';
    const date = day(a.day);
    const name = a.kind === 'hearing' ? 'Розклад ДСА' : a.kind === 'decisions' ? 'ЄДРСР' : 'ДСА';
    const labels = {
      courtStage: 'Інстанція',
      court: 'Суд',
      judge: 'Суддя',
      courtPanel: 'Склад суду',
      courtProceeding: 'Провадження',
    };
    const fields = a.fields.map((k) => labels[k]).join(', ');
    return `<small class="ct-source" title="${esc(fields)}">${icon('building')}${name} · ${date}${a.hearingDay ? ' · засідання ' + day(a.hearingDay) : ''}</small>`;
  }
  const term = (title, x) => (x ? `<dt>${title}</dt><dd>${esc(x)}</dd>` : '');
  function summary(m) {
    return (
      term('Етап', m.courtStage) +
      term('№ провадження', m.courtProceeding) +
      term('Склад суду', m.courtPanel) +
      (source(m.id, 0) ? '<dt>Джерело</dt><dd>' + source(m.id, 0) + '</dd>' : '')
    );
  }
  function instanceBar(m) {
    const records = courtLinks(m),
      active = records.filter((x) => trackKey(x.courtNumber));
    if (!active.length) return '';
    const counts = new Map();
    const label = (x) => x.courtStage || dsaStage(x.court, x.courtProceeding) || 'Провадження';
    for (const row of active) counts.set(label(row), (counts.get(label(row)) || 0) + 1);
    const order = [
      'Досудове розслідування',
      'Перша інстанція',
      'Підготовче провадження',
      'Судовий розгляд',
      'Апеляція',
      'Касація',
      'Виконання',
    ];
    const rank = (x) => (order.includes(label(x)) ? order.indexOf(label(x)) : 10);
    const steps =
      active.length > 1
        ? active
            .sort((a, b) => rank(a) - rank(b))
            .map((x) => {
              const title =
                label(x) +
                (counts.get(label(x)) > 1 ? ' · ' + (x.courtProceeding || x.courtNumber) : '');
              return button(esc(title), 'ct-jump', 'data-index="' + records.indexOf(x) + '"', 'link');
            })
            .join('')
        : '';
    const add =
      m.canEdit && trackKey(m.courtNumber)
        ? button(
            icon('plus') + 'Додати інстанцію',
            'ct-add-to-case',
            'data-id="' + esc(m.id) + '"',
            'link',
          )
        : '';
    return steps || add
      ? '<div class="ct-instance-bar" role="group" aria-label="Інстанції справи">' +
          steps +
          add +
          '</div>'
      : '';
  }
  function targetFor(m, row) {
    const level = instanceOf(row.courtStage) || dsaStage(row.court, row.courtProceeding);
    const same = courtLinks(m)
      .map((x, i) => ({ x, i }))
      .filter(({ x }) => {
        if (trackKey(x.courtNumber) !== trackKey(row.courtNumber)) return false;
        if (x.court && courtKey(x.court) !== courtKey(row.court)) return false;
        if (
          x.courtProceeding &&
          courtNumberKey(x.courtProceeding) !== courtNumberKey(row.courtProceeding)
        )
          return false;
        const old = instanceOf(x.courtStage) || dsaStage(x.court, x.courtProceeding);
        return !old || old === level;
      });
    return same.length === 1 ? same[0].i : -1;
  }
  function cards(m) {
    const other = m.courtLinks || [],
      options = facts(m.id)?.options || [];
    if (!other.length && !options.length) return '';
    return `<div class="ct-cards">${other
      .map(
        (
          row,
          i,
        ) => `<article class="ct-record" tabindex="-1" data-ct-index="${i + 1}"><div><strong>${esc(row.courtStage || 'Судове провадження')}</strong><span>№ ${esc(row.courtNumber)}</span></div>
   <dl>${term('Суд', row.court) + term('Суддя', row.judge) + term('Склад суду', row.courtPanel) + term('Провадження', row.courtProceeding)}</dl>${source(m.id, i + 1)}</article>`,
      )
      .join('')}
   ${
     options.length
       ? `<details class="ct-matches"><summary>Інші відомості ДСА · ${options.length}</summary>
    <p>Перевірте суд і номер провадження. Відомості в картці залишаються без змін.</p>
    ${options
      .map(
        (x, i) => `<div class="ct-variant">${variant(x)}
    ${m.canEdit ? button(targetFor(m, x) >= 0 ? 'Переглянути зміни' : 'Додати до картки', 'ct-alternative', `data-id="${esc(m.id)}" data-index="${i}"`, 'link') : ''}</div>`,
      )
      .join('')}</details>`
       : ''
   }</div>`;
  }
  function variant(link) {
    const parties = courtParties(link.parties),
      likely = likelyParty(parties);
    const stage = link.courtStage || dsaStage(link.court, link.courtProceeding);
    return `<div><small>№ ${esc(link.courtNumber)}${link.courtProceeding ? ' · № ' + esc(link.courtProceeding) : ''} · ${link.start ? 'Засідання' : 'ДСА'} ${esc(day(link.day))}</small>
   <strong>${stage ? esc(stage) + ' · ' : ''}${esc(link.court)}</strong>${link.judge ? `<p>Суддя · ${esc(link.judge)}</p>` : ''}${link.courtPanel && link.courtPanel !== link.judge ? `<p>Склад суду · ${esc(link.courtPanel)}</p>` : ''}
   ${
     parties
       ? `<div class="ct-parties"><small>Учасники${parties.via ? ' · Адвокат як ' + esc(parties.via) : ''}</small>
    <ul>${parties.list.map((x) => `<li class="${x === likely ? 'ct-likely' : ''}"><span>${esc(x.role)}</span><b>${esc(x.name)}${x === likely ? ' · ймовірний клієнт' : ''}</b></li>`).join('')}</ul>
    ${parties.partial ? '<p>ДСА надала неповний перелік або частину імен приховано.</p>' : ''}</div>`
       : ''
   }</div>`;
  }
  function partyPicker(r) {
    const parties = r.courtParties;
    if (!parties?.list.some((x) => canBeClient(x.role))) return '';
    return `<div class="field full ct-choose">
   <div class="ct-party-title">${icon('clients')}Кого представляє адвокат?${parties.via ? `<small>${esc(parties.via)}</small>` : ''}</div>
   <div class="ct-party-options" role="group" aria-label="Учасники справи за даними ДСА">
    ${parties.list.map((x, i) => (canBeClient(x.role) ? `<button type="button" data-ct-party="${i}" aria-pressed="false"><span>${esc(x.role)}</span><b>${esc(x.name)}</b>${icon('check')}</button>` : '')).join('')}
   </div><span class="ct-party-hint" role="status" data-party-hint></span></div>`;
  }
  function wireParties(form, r) {
    const host = form.querySelector('.ct-choose'),
      search = form.querySelector('#client-search');
    if (!host || !search) return;
    const parties = r.courtParties,
      likely = likelyParty(parties),
      note = host.querySelector('[data-party-hint]');
    const choices = host.querySelectorAll('[data-ct-party]');
    const prompt = 'Оберіть учасника, щоб знайти його в базі або створити картку з цим ім’ям.';
    const set = (item, automatic = false) => {
      for (const b of choices)
        b.setAttribute(
          'aria-pressed',
          String(!!item && parties.list[Number(b.dataset.ctParty)] === item),
        );
      note.textContent = prompt;
      if (!item) return;
      search.value = item.name;
      const existing = state().clients.some((c) => normalize(c.name) === normalize(item.name));
      note.textContent =
        (automatic ? 'Збіг за роллю. Перевірте ПІБ. ' : '') +
        (existing
          ? 'Є збіг у базі. Виберіть клієнта в полі нижче.'
          : 'Якщо збігів у базі немає, натисніть «Новий клієнт».');
    };
    set(likely, true);
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ct-party]');
      if (!b) return;
      const item = parties.list[Number(b.dataset.ctParty)];
      if (b.getAttribute('aria-pressed') === 'true') {
        search.value = '';
        set(null);
        return;
      }
      set(item);
      if (state().clients.some((c) => normalize(c.name).includes(normalize(item.name)))) search.focus();
    });
    search.addEventListener('input', () => set(null));
    form.addEventListener('change', () => {
      if (form.querySelector('.picked-clients input:checked') && !search.value) {
        set(null);
        note.textContent = 'Клієнта вибрано. За потреби додайте ще одного учасника.';
      }
    });
  }
  function primary(r) {
    return (
      inputField(
        'courtNumber',
        'Судовий номер',
        r.courtNumber,
        'text',
        false,
        '',
        'maxlength="100" placeholder="Наприклад, 461/123/26"',
      ) +
      selectField('courtStage', 'Етап у цьому суді', stages, r.courtStage) +
      inputField('court', 'Суд', r.court, 'text', true, '', 'placeholder="Введіть назву суду"') +
      `<div class="field full suggestion-row" data-suggest-for="court"></div>` +
      inputField('judge', 'Суддя', r.judge) +
      inputField(
        'courtProceeding',
        'Номер провадження в суді',
        r.courtProceeding,
        'text',
        false,
        '',
        'maxlength="100"',
      ) +
      `<div class="field full suggestion-row" data-suggest-for="judge"></div>` +
      textareaField('courtPanel', 'Склад суду', r.courtPanel || '', 2) +
      `<div class="ct-more field full">${source(r.id, 0)}
   <div class="ct-links-list"></div>
   <div class="ct-line ct-additions"><div>${button(icon('plus') + 'Додати інстанцію', 'ct-next', '', 'link')}${button('Додати суд або номер', 'ct-add', '', 'link')}</div>
   <small>ДСА оновлює знайдені інстанції за номером справи. Внесені вручну дані зберігаються.</small></div></div>`
    );
  }
  function secondary(link) {
    const field = (k, label, extra = '') =>
      `<label class="field ${k === 'court' || k === 'courtPanel' ? 'full' : ''}"><span>${label}</span><input data-ct="${k}" value="${esc(link[k] || '')}" ${extra}></label>`;
    return `<section class="ct-entry"><div class="ct-line"><strong>Додаткове провадження</strong>
    <div>${button('Зробити основним', 'ct-promote', '', 'link') + ib('trash', 'ct-remove', '', 'Прибрати провадження')}</div></div>
   <div class="ct-grid">
    ${field('courtNumber', 'Судовий номер *', 'required maxlength="100" placeholder="461/123/26"')}
    <label class="field"><span>Етап у цьому суді</span><select data-ct="courtStage">${stages.map(([v, t]) => `<option value="${esc(v)}" ${v === link.courtStage ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    ${field('court', 'Суд', 'maxlength="260"') + field('judge', 'Суддя', 'maxlength="520"') + field('courtProceeding', 'Номер провадження в суді', 'maxlength="100"')}
    <label class="field full"><span>Склад суду</span><textarea data-ct="courtPanel" maxlength="1100" rows="2">${esc(link.courtPanel || '')}</textarea></label>
   </div></section>`;
  }
  function controls(form, root) {
    return Object.fromEntries(
      COURT_FIELDS.map((k) => [
        k,
        root ? root.querySelector('[data-ct="' + k + '"]') : form.elements[k],
      ]),
    );
  }
  function values(fields) {
    return Object.fromEntries(COURT_FIELDS.map((k) => [k, fields[k].value.trim()]));
  }
  function load(fields, row) {
    for (const k of COURT_FIELDS) fields[k].value = row[k] || '';
  }
  // Keep verified suggestions live until the user explicitly changes the
  // source fields. A routine edit of the title must not freeze the DSA data.
  function mark(field, origin) {
    delete field.dataset.dsa;
    field.title = '';
    if (!origin || !field.value) return;
    field.dataset.dsa = origin;
    field.title =
      origin === 'live'
        ? 'Оновлюється за даними ДСА'
        : 'Заповнено з ДСА. Внесені вручну зміни збережуться.';
  }
  function observe(fields, info, stamp = '', proposalDay = '') {
    const automatic = info?.automatic;
    const originDay = stamp.slice(0, 10);
    const picked = proposalDay || automatic;
    fields.courtNumber.dataset.sourceDay =
      proposalDay || (info?.day > originDay ? info.day : originDay) || '';
    for (const k of COURT_FIELDS) {
      const fromCase =
        (k === 'judge' && stamp.includes('J')) || (k === 'courtPanel' && stamp.includes('P'));
      if (info?.fields?.includes(k)) mark(fields[k], 'live');
      if (fromCase || (picked && !['courtNumber', 'courtStage'].includes(k)))
        mark(fields[k], 'selected');
      fields[k].addEventListener('input', () => {
        mark(fields[k]);
        const entry = fields.courtNumber.closest('.ct-entry');
        if (entry) delete entry.dataset.automatic;
        const reset =
          k === 'judge'
            ? ['courtPanel']
            : k === 'courtNumber'
              ? ['court', 'judge', 'courtPanel', 'courtProceeding']
              : k === 'courtStage' &&
                  instanceOf(fields.courtStage.value) &&
                  dsaStage(fields.court.value, fields.courtProceeding.value) &&
                  instanceOf(fields.courtStage.value) !==
                    dsaStage(fields.court.value, fields.courtProceeding.value)
                ? ['court', 'judge', 'courtPanel', 'courtProceeding']
                : k === 'court'
                  ? ['judge', 'courtPanel', 'courtProceeding']
                  : k === 'courtProceeding'
                    ? ['judge', 'courtPanel']
                    : [];
        for (const f of reset)
          if (fields[f].dataset.dsa) {
            fields[f].value = '';
            mark(fields[f]);
          }
        updateSource(fields);
      });
    }
  }
  function updateSource(fields) {
    const root =
      fields.courtNumber.closest('.ct-entry') || fields.courtNumber.form?.querySelector('.ct-more');
    const note = root?.querySelector(':scope > .ct-source');
    if (note) note.hidden = !Object.values(fields).some((x) => x.dataset.dsa);
  }
  function userValues(fields) {
    const row = values(fields);
    for (const k of COURT_FIELDS) if (fields[k].dataset.dsa === 'live') row[k] = '';
    return row;
  }
  function wire(form, r, extra) {
    const holder = form.querySelector('.ct-links-list'),
      primaryFields = controls(form);
    wireParties(form, r);
    observe(primaryFields, auto(r.id, 0), r.courtDsa?.[0], r.dsaDays?.[0]);
    if (r.courtSelection) {
      for (const box of form.querySelectorAll('input[name="memberIds"]')) {
        if (![state().actor.id, r.courtSelection.seat].includes(box.value)) continue;
        box.checked = true;
        box.disabled = true;
        box.closest('label').title = 'Ви й вибраний адвокат входите до команди цієї справи.';
        const field = document.createElement('input');
        field.type = 'hidden';
        field.name = box.name;
        field.value = box.value;
        form.append(field);
      }
    }
    const append = (row, index) => {
      holder.insertAdjacentHTML('beforeend', secondary(row));
      const root = holder.lastElementChild;
      const fields = controls(form, root);
      if (index != null) root.insertAdjacentHTML('beforeend', source(r.id, index));
      const info = index != null ? auto(r.id, index) : null;
      if (info?.automatic) {
        root.dataset.automatic = 'true';
        root.querySelector('.ct-line strong').textContent = 'Інстанція з ДСА';
      }
      observe(
        fields,
        info,
        index != null ? r.courtDsa?.[index] : '',
        index != null ? r.dsaDays?.[index] : row.day,
      );
      return root;
    };
    (r.courtLinks || []).forEach((x, i) => append(x, i + 1));
    if (extra) {
      const index = targetFor(r, extra);
      let target;
      if (index < 0) target = append(extra).querySelector('select');
      else {
        // Fill an existing placeholder or offer a reviewed correction. Appending
        // the same court/proceeding would make the form impossible to save.
        const root = index ? holder.children[index - 1] : null,
          fields = controls(form, root);
        if (root) delete root.dataset.automatic;
        fields.courtNumber.dataset.sourceDay = extra.day || '';
        for (const key of COURT_FIELDS) {
          if (!extra[key] || key === 'courtNumber' || (key === 'courtStage' && fields[key].value))
            continue;
          if (key === 'court' && fields[key].value) continue;
          fields[key].value = extra[key];
          mark(fields[key], key === 'courtStage' ? '' : 'selected');
        }
        target = fields.judge;
        toast('Перевірте запропоновані дані суду перед збереженням.');
      }
      requestAnimationFrame(() => {
        target.scrollIntoView({ block: 'center' });
        target.focus({ preventScroll: true });
      });
      form.dispatchEvent(new Event('input', { bubbles: true }));
    }
    form.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]'),
        action = btn?.dataset.action;
      if (!['ct-add', 'ct-next', 'ct-remove', 'ct-promote'].includes(action)) return;
      event.preventDefault();
      event.stopPropagation();
      const root = btn.closest('.ct-entry');
      if (action === 'ct-add' || action === 'ct-next') {
        if (holder.children.length >= 60)
          return toast('В одній справі може бути до 60 додаткових номерів.', true);
        const row = {};
        if (action === 'ct-next') {
          row.courtNumber = primaryFields.courtNumber.value.trim();
          if (!trackKey(row.courtNumber)) {
            primaryFields.courtNumber.focus();
            return toast('Спочатку вкажіть судовий номер основної інстанції.', true);
          }
          const links = [
            values(primaryFields),
            ...[...holder.children].map((root) => values(controls(form, root))),
          ];
          const used = new Set(
            links
              .filter((x) => trackKey(x.courtNumber) === trackKey(row.courtNumber))
              .map((x) => instanceOf(x.courtStage) || dsaStage(x.court, x.courtProceeding)),
          );
          const base =
            instanceOf(links[0].courtStage) || dsaStage(links[0].court, links[0].courtProceeding);
          const order =
            base === 'Апеляція'
              ? ['Касація', 'Перша інстанція']
              : base === 'Досудове розслідування'
                ? ['Перша інстанція', 'Апеляція', 'Касація']
                : ['Апеляція', 'Касація', 'Перша інстанція'];
          row.courtStage = order.find((stage) => !used.has(stage)) || '';
        }
        const added = append(row),
          target = added.querySelector(action === 'ct-next' ? 'select' : 'input');
        target.focus({ preventScroll: true });
        added.scrollIntoView({ block: 'center' });
      } else if (action === 'ct-remove') {
        root.remove();
        form.querySelector('[data-action="ct-add"]').focus();
      } else {
        const fields = controls(form, root),
          next = values(fields),
          prior = values(primaryFields);
        if (!next.courtNumber) return fields.courtNumber.reportValidity();
        if (!prior.courtNumber && Object.values(prior).some(Boolean))
          return toast('Спочатку додайте номер до основного суду або очистьте його поля.', true);
        const markA = form.querySelector('.ct-more > .ct-source'),
          markB = root.querySelector(':scope > .ct-source');
        if (markA) root.append(markA);
        if (markB) holder.before(markB);
        delete root.dataset.automatic;
        root.querySelector('.ct-line strong').textContent = 'Додаткове провадження';
        const dayA = primaryFields.courtNumber.dataset.sourceDay,
          dayB = fields.courtNumber.dataset.sourceDay;
        load(primaryFields, next);
        load(fields, prior);
        primaryFields.courtNumber.dataset.sourceDay = dayB || '';
        fields.courtNumber.dataset.sourceDay = dayA || '';
        for (const key of COURT_FIELDS) {
          const from = fields[key].dataset.dsa,
            to = primaryFields[key].dataset.dsa;
          mark(primaryFields[key], from);
          mark(fields[key], to);
        }
        if (!prior.courtNumber) root.remove();
        primaryFields.courtNumber.focus();
      }
      form.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  function collect(form, data, record) {
    const primary = controls(form);
    const sourceStamp = (fields) => {
      const day = fields.courtNumber.dataset.sourceDay;
      const flags =
        (fields.judge.dataset.dsa === 'selected' ? 'J' : '') +
        (fields.courtPanel.dataset.dsa === 'selected' ? 'P' : '');
      return day && flags ? day + ':' + flags : '';
    };
    Object.assign(data, userValues(primary));
    const extras = [...form.querySelectorAll('.ct-entry:not([data-automatic])')].map((root) =>
      controls(form, root),
    );
    const rows = extras.map(userValues),
      stamps = [primary, ...extras].map(sourceStamp);
    if (rows.length || record?.courtLinks) data.courtLinks = rows;
    if (stamps.some(Boolean) || record?.courtDsa) data.courtDsa = stamps;
  }

  function hearingFields() {
    return '<div class="field full" data-hearing-courts hidden><label for="hearing-link">Суд і провадження</label><select id="hearing-link"></select><input type="hidden" name="courtNumber" disabled></div>';
  }
  function wireHearing(form, record) {
    const host = form.querySelector('[data-hearing-courts]'),
      select = host.querySelector('select'),
      number = host.querySelector('input'),
      court = form.elements.court;
    let links = [];
    function change() {
      const current = links[Number(select.value)];
      number.disabled = !current?.courtNumber;
      number.value = current?.courtNumber || '';
      if (current) court.value = current.court || '';
    }
    function redraw(initial) {
      const m = state().matters.find((x) => x.id === form.elements.matterId.value);
      links = m ? courtLinks(m).filter((x) => x.courtNumber) : [];
      let i = initial
        ? links.findIndex(
            (x) =>
              courtNumberKey(x.courtNumber) === courtNumberKey(record.courtNumber) &&
              (!record.court || courtKey(x.court) === courtKey(record.court)),
          )
        : -1;
      if (i < 0 && initial && record.courtNumber)
        i = links.findIndex((x) => courtNumberKey(x.courtNumber) === courtNumberKey(record.courtNumber));
      if (i < 0 && initial && record.court)
        i = links.findIndex((x) => courtKey(x.court) === courtKey(record.court));
      host.hidden = !m?.courtLinks?.length;
      select.innerHTML = links
        .map(
          (x, n) =>
            `<option value="${n}">${esc([x.courtStage, '№ ' + x.courtNumber, x.courtProceeding, x.court].filter(Boolean).join(' · '))}</option>`,
        )
        .join('');
      if (links.length) select.value = String(Math.max(0, i));
      const value = court.value;
      change();
      if (initial && record.court) court.value = record.court;
      else if (!links.length) court.value = value;
      if (initial && record.courtNumber && i < 0) {
        number.value = record.courtNumber;
        number.disabled = false;
        court.value = value;
      }
      if (!m && !initial) court.value = '';
    }
    select.addEventListener('change', change);
    form.elements.matterId.addEventListener('change', () => redraw(false));
    form.addEventListener('click', (e) => {
      if (!e.target.closest('[data-repeat-hearing]')) return;
      const last = state()
        .hearings.filter((h) => h.matterId === form.elements.matterId.value)
        .sort((a, b) => b.start.localeCompare(a.start))[0];
      const i = links.indexOf(
        hearingLink(
          state().matters.find((x) => x.id === last?.matterId),
          last || {},
        ),
      );
      if (i >= 0) {
        const value = court.value;
        select.value = String(i);
        change();
        if (value) court.value = value;
      }
    });
    redraw(true);
  }
  const proposalButton = () => '',
    teamNote = () => '';
  function handle(action, d, element) {
    if (action === 'ct-jump') {
      const section = element.closest('.case-facts');
      const card =
        Number(d.index) === 0
          ? section?.querySelector('.case-court-facts')
          : section?.querySelector('[data-ct-index="' + Number(d.index) + '"]');
      if (card) {
        card.tabIndex = -1;
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'center' });
      }
      return;
    }
    if (action === 'ct-add-to-case') {
      if (!state().matters.some((x) => x.id === d.id && x.canEdit)) return;
      openEditor('matters', d.id);
      document.querySelector('#record-form [data-action="ct-next"]')?.click();
      return;
    }
    if (action === 'ct-alternative') {
      const row = facts(d.id)?.options?.[Number(d.index)];
      if (row) openEditor('matters', d.id, { courtAddition: { ...keys(row), day: row.day } });
      return;
    }
  }
  return {
    summary,
    cards,
    primary,
    wire,
    collect,
    proposalButton,
    teamNote,
    partyPicker,
    instanceBar,
    handle,
    hearingFields,
    wireHearing,
  };
}
