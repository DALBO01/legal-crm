import {
  ENFORCEMENT_STATES,
  OFFICER_TYPES,
  collectionFigures,
  remainingDebt,
} from '../src/enforcement.mjs';
import { CURRENCY_OPTIONS } from '../src/calculations.mjs';
import { formatPhoneList } from '../src/phone-format.mjs';
import { workAppearance } from './workspaces.mjs';
import { hearingMatterPicker } from './hearing-matter-picker.mjs';

const closed = (r) => ENFORCEMENT_STATES.slice(3).includes(r.status);
const caption = (r) => (r.number ? 'ВП № ' + r.number : 'ВП без номера');
const normalized = (x) =>
  String(x || '')
    .normalize('NFKC')
    .toLocaleLowerCase('uk')
    .replace(/[№\s()+-]+/gu, '');
const byRecent = (a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
const courts = (m) => (m ? [m, ...(m.courtLinks || [])].filter((x) => x.courtNumber) : []);
const options = { context: 'enforcements', repeat: false };
export function createEnforcementUI(ctx) {
  const {
    state,
    esc,
    icon,
    button,
    ib,
    head,
    badge,
    searchToolbar,
    money,
    dateLabel,
    today,
    showModal,
    pageRows,
    footer,
    inputField,
    selectField,
    textareaField,
    matter,
    client,
  } = ctx;
  const status = (r) =>
    badge(r.status, r.status === 'Відкрито' ? 'green' : r.status === 'Зупинено' ? 'amber' : '');
  const matters = () => state().matters.filter((m) => m.canWrite);
  const link = (m) =>
    state().permissions.modules.includes('matters')
      ? button(esc(m.number + ' · ' + m.title), 'open-matter', `data-id="${esc(m.id)}"`, 'link')
      : esc(m.number + ' · ' + m.title);
  const add = (m) =>
    m && !m.canWrite
      ? ''
      : button(
          icon('plus') + 'Нове провадження',
          'new-enforcement',
          m ? `data-matter="${esc(m.id)}"` : '',
          'primary',
        );
  const edit = (r) =>
    r.canEdit
      ? button(
          icon('edit') + 'Редагувати',
          'edit',
          `data-table="enforcements" data-id="${esc(r.id)}"`,
          'primary',
        )
      : '';
  const followUp = (r) =>
    !closed(r) && r.controlDate
      ? `<div class="vp-date ${r.controlDate < today() ? 'vp-late' : ''}">${r.controlDate < today() ? 'Прострочено' : r.controlDate === today() ? 'Сьогодні' : 'Контроль'} · ${esc(dateLabel(r.controlDate))}</div>`
      : '';
  function list(records, m) {
    const inCase = !!m;
    const table = (inCase ? records : pageRows(records))
      .map((r) => {
        const parent = matter(r.matterId),
          attrs = `data-id="${esc(r.id)}"`;
        const balance =
          r.canFinance && r.debt
            ? `<strong>${money(r.debt.amount, r.debt.currency)}</strong><small>Залишок · ${money(remainingDebt(r.debt), r.debt.currency)}</small>`
            : `<span class="muted">${r.canFinance ? '—' : 'Обмежено'}</span>`;
        return `<tr>
    <td><button type="button" class="table-link vp-number" data-action="enforcement-detail" ${attrs}>${esc(caption(r))}</button>
    <small>${esc(r.document || r.courtNumber || '')}</small>${inCase ? '' : `<div class="vp-parent">${link(parent)}</div>`}</td>
    <td><strong>${esc(r.executor || 'Не вказано')}</strong><small>${esc(formatPhoneList(r.phone) || r.office || r.executorType || '')}</small></td>
    <td class="vp-sum">${balance}</td>
    <td>${status(r)}${followUp(r)}${r.nextStep && !closed(r) ? `<small>${esc(r.nextStep)}</small>` : ''}</td>
    <td>${ib('chevron', 'enforcement-detail', attrs, 'Відкрити ' + caption(r))}</td></tr>`;
      })
      .join('');
    return `<div class="table-wrap"><table class="vp-table"><thead><tr><th>${inCase ? 'Провадження' : 'Провадження та справа'}</th><th>Виконавець</th><th class="vp-sum">Сума за документом</th><th>Стан і контроль</th><th aria-label="Дії"></th></tr></thead><tbody>${table}</tbody></table></div>${!inCase && records.length > ctx.pageSize ? footer(records.length) : ''}`;
  }
  function placeholder(title, hint) {
    return `<div class="vp-empty"><span>${icon('enforcement')}</span><h3>${esc(title)}</h3><p>${esc(hint)}</p></div>`;
  }
  function view(tab, query) {
    const s = state(),
      all = s.enforcements;
    const tabs = [
      ['all', 'Усі', () => true],
      ['active', 'У роботі', (r) => !closed(r)],
      ['control', 'На контролі', (r) => !closed(r) && !!r.controlDate],
      ['done', 'Завершені', closed],
    ];
    const words = query.trim().split(/\s+/u).map(normalized).filter(Boolean);
    const matches = all.filter((r) => {
      const m = matter(r.matterId);
      const text = [
        caption(r),
        r.number,
        r.courtNumber,
        r.executor,
        r.certificate,
        r.office,
        r.email,
        r.phone,
        formatPhoneList(r.phone),
        r.creditor,
        r.debtor,
        r.document,
        r.issuedBy,
        r.nextStep,
        r.status,
        m.number,
        m.title,
        m.courtNumber,
        ...(m.courtLinks || []).map((c) => c.courtNumber),
        ...m.clientIds.map((id) => client(id)?.name),
      ]
        .map(normalized)
        .join(' ');
      return words.every((word) => text.includes(word));
    });
    const filter = tabs.find(([id]) => id === tab) || tabs[0];
    const records = matches
      .filter(filter[2])
      .sort((a, b) =>
        tab === 'control'
          ? a.controlDate.localeCompare(b.controlDate) || byRecent(a, b)
          : byRecent(a, b),
      );
    const hasCases = !!matters().length;
    const action = hasCases
      ? add()
      : s.actor.role !== 'trainee' && s.permissions.modules.includes('matters')
        ? button(icon('plus') + 'Нова справа', 'new-matter', '', 'primary')
        : '';
    const empty = all.length
      ? placeholder('Збігів немає', 'Змініть пошук або фільтр проваджень.')
      : placeholder(
          'Ще немає проваджень',
          hasCases
            ? 'Натисніть «Нове провадження» та виберіть справу.'
            : action
              ? 'Спочатку створіть справу, з якою пов’язане провадження.'
              : 'Для додавання потрібна справа з правом редагування.',
        );
    const controls = `<div class="vp-tabs" aria-label="Провадження за станом">${tabs.map(([id, label, fn]) => button(label + '<span>' + matches.filter(fn).length + '</span>', 'tab', `data-value="${id}" aria-pressed="${id === filter[0]}"`, filter[0] === id ? 'active' : '')).join('')}</div>`;
    return `<section class="work-surface work-enforcement" ${workAppearance(s)}>
   ${head('Виконавчі провадження', 'Документи, виконавці та стягнення за справами', action)}
   <section class="panel vp-panel">${searchToolbar('Номер ВП, справа або виконавець…', controls)}
   ${records.length ? list(records) : empty}</section></section>`;
  }
  function inMatter(m) {
    const rows = state()
      .enforcements.filter((r) => r.matterId === m.id)
      .sort(byRecent);
    return `<section class="panel vp-panel vp-in-case"><div class="panel-title"><h3>Виконавчі провадження</h3>${add(m)}</div>
    ${rows.length ? list(rows, m) : placeholder('До цієї справи ще не додали проваджень', m.canWrite ? 'Створіть окремий запис для кожного виконавчого документа.' : 'Тут з’являться провадження команди справи.')}</section>`;
  }
  function detail(id) {
    const r = state().enforcements.find((r) => r.id === id);
    if (!r) return;
    const m = matter(r.matterId);
    const fact = (label, value) =>
      value ? `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>` : '';
    const day = (d) => (d ? dateLabel(d) : '');
    const amounts =
      r.canFinance && r.debt
        ? `<div class="vp-figures">${[
            ['За документом', r.debt.amount],
            ['Стягнуто', r.debt.received],
            ['Залишок', remainingDebt(r.debt)],
          ]
            .map(
              ([label, value]) =>
                `<div><span>${label}</span><strong>${money(value, r.debt.currency)}</strong></div>`,
            )
            .join('')}</div>`
        : '';
    const section = (title, body) =>
      body ? `<section><h3>${esc(title)}</h3><dl>${body}</dl></section>` : '';
    const body = `<div class="vp-detail"><header><div>${status(r)}${r.opened ? ' · ' + esc(day(r.opened)) : ''}</div><strong>${esc(m.number + ' · ' + m.title)}</strong></header>${amounts}
   ${section('Виконавець', fact('ПІБ', r.executor) + fact('Тип', r.executorType) + fact('№ посвідчення', r.certificate) + fact('Телефон', formatPhoneList(r.phone)) + fact('Пошта', r.email) + fact('Відділ або офіс', r.office))}
   ${section('Сторони й документ', fact('Стягувач', r.creditor) + fact('Боржник', r.debtor) + fact('Документ', r.document) + fact('Дата видачі', day(r.documentDate)) + fact('Орган видачі', r.issuedBy) + fact('Судова справа', r.courtNumber))}
   ${section('Робота у справі', fact('Наступна дія', r.nextStep) + fact('Дата контролю', day(r.controlDate)) + fact('Примітка', r.notes))}
   </div>`;
    const open = state().permissions.modules.includes('matters')
      ? button('До справи', 'enforcement-matter', `data-id="${esc(m.id)}"`)
      : '';
    showModal(
      caption(r),
      body,
      open + '<span style="flex:1"></span>' + button('Закрити', 'close-modal') + edit(r),
      'wide vp-modal',
    );
  }
  function fields(r) {
    const parent = matter(r.matterId);
    const pick =
      r.id || parent
        ? `<div class="field full vp-fixed"><span>Справа</span><strong>${esc(parent.number + ' · ' + parent.title)}</strong><input type="hidden" name="matterId" value="${esc(parent.id)}"></div>`
        : hearingMatterPicker(state(), '', esc, options);
    const heading = (title) => `<h3 class="field full vp-heading">${esc(title)}</h3>`;
    const field = (key, label, type = 'text', attrs = '') =>
      inputField(key, label, r[key], type, false, '', attrs);
    const amount = (key, label, value) =>
      inputField(
        key,
        label,
        value ?? '',
        'text',
        false,
        '',
        'inputmode="decimal" maxlength="20" placeholder="0,00"',
      );
    return (
      pick +
      field('number', 'Номер ВП', 'text', 'maxlength="80" placeholder="Наприклад, 12345678"') +
      selectField('status', 'Стан', ENFORCEMENT_STATES, r.status || 'Відкрито') +
      field('opened', 'Дата відкриття', 'date') +
      field('courtNumber', 'Номер судової справи', 'text', 'list="vp-courts" maxlength="100"') +
      `<datalist id="vp-courts"></datalist><datalist id="vp-parties"></datalist>` +
      `<fieldset class="field full vp-money" hidden disabled><legend>Стягнення</legend><div>${amount('amount', 'Сума за документом', r.debt?.amount)}${amount('received', 'Уже стягнуто', r.debt?.received)}${selectField('currency', 'Валюта', CURRENCY_OPTIONS, r.debt?.currency || 'UAH')}</div>
    <output aria-live="polite" id="vp-balance"></output></fieldset>` +
      heading('Виконавець') +
      field('executor', 'ПІБ виконавця', 'text', 'maxlength="250"') +
      selectField(
        'executorType',
        'Тип виконавця',
        [['', 'Не вказано'], ...OFFICER_TYPES],
        r.executorType,
      ) +
      field('phone', 'Телефон виконавця') +
      field('email', 'Електронна пошта', 'email', 'maxlength="254"') +
      field('certificate', 'Номер посвідчення') +
      field('office', 'Відділ ДВС або офіс виконавця') +
      heading('Сторони й виконавчий документ') +
      field('creditor', 'Стягувач', 'text', 'list="vp-parties"') +
      field('debtor', 'Боржник', 'text', 'list="vp-parties"') +
      field('document', 'Назва й номер документа') +
      field('documentDate', 'Дата видачі', 'date') +
      inputField('issuedBy', 'Суд або орган, що видав документ', r.issuedBy, 'text', true) +
      heading('Контроль') +
      field('nextStep', 'Наступна дія') +
      field('controlDate', 'Дата контролю', 'date') +
      textareaField('notes', 'Примітка', r.notes || '', 2)
    );
  }
  function wire(form, r) {
    const f = form.elements,
      group = form.querySelector('.vp-money'),
      balance = form.querySelector('#vp-balance');
    const updateSum = () => {
      if (group.disabled) return;
      try {
        const debt = collectionFigures({
          amount: f.amount.value,
          received: f.received.value,
          currency: f.currency.value,
        });
        balance.textContent = debt
          ? 'Залишок до стягнення · ' + money(remainingDebt(debt), debt.currency)
          : 'Для немайнового рішення залиште суми порожніми.';
        balance.classList.remove('vp-late');
      } catch (e) {
        balance.textContent = e.message;
        balance.classList.add('vp-late');
      }
    };
    let autoNumber = '',
      autoCourt = '';
    const suggest = () => {
      const parent = matter(f.matterId.value),
        links = courts(parent);
      group.disabled = group.hidden = !parent?.canFinance;
      if (!f.courtNumber.value || f.courtNumber.value === autoNumber) {
        autoNumber = !r.id && links.length === 1 ? links[0].courtNumber : '';
        f.courtNumber.value = autoNumber;
      }
      const matches = links.filter((x) => x.courtNumber === f.courtNumber.value);
      if (!f.issuedBy.value || f.issuedBy.value === autoCourt) {
        autoCourt = !r.id && matches.length === 1 ? matches[0].court || '' : '';
        f.issuedBy.value = autoCourt;
      }
      form.querySelector('#vp-courts').innerHTML = links
        .map((x) => `<option value="${esc(x.courtNumber)}">${esc(x.court || '')}</option>`)
        .join('');
      form.querySelector('#vp-parties').innerHTML = (parent?.clientIds || [])
        .map((id) => client(id)?.name)
        .filter(Boolean)
        .map((name) => `<option value="${esc(name)}"></option>`)
        .join('');
      updateSum();
    };
    const required = () => {
      const needed = f.status.value !== 'Підготовка';
      f.number.required = needed;
      form.querySelector('label[for="field-number"]').textContent = 'Номер ВП' + (needed ? ' *' : '');
      f.document.required = !needed && !f.number.value.trim();
      form.querySelector('label[for="field-document"]').textContent =
        'Назва й номер документа' + (f.document.required ? ' *' : '');
    };
    f.status.addEventListener('change', required);
    f.number.addEventListener('input', required);
    f.matterId.addEventListener('change', suggest);
    f.courtNumber.addEventListener('change', suggest);
    group.addEventListener('input', updateSum);
    group.addEventListener('change', updateSum);
    suggest();
    required();
  }
  function collect(data, r) {
    if (Object.hasOwn(data, 'amount')) {
      const { amount, received, currency } = data;
      if (r?.debt || amount.trim() || received.trim()) data.debt = { amount, received, currency };
    }
    delete data.amount;
    delete data.received;
    delete data.currency;
  }
  return { view, inMatter, detail, fields, wire, collect };
}
