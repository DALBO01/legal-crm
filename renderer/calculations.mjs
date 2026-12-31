import {
  CURRENCIES,
  CURRENCY_OPTIONS,
  currencyHistoryLocked,
  calculationRows,
  cents,
} from '../src/calculations.mjs';
import { feeSettlementControl } from './fee-settlement.mjs';
import { hearingMatterPicker, wireHearingMatterPicker } from './hearing-matter-picker.mjs';

export function createCalculationsUI({
  state,
  esc,
  icon,
  button,
  money,
  dateLabel,
  today,
  searchToolbar,
  query,
  refresh,
  command,
  showModal,
  closeModal,
  dialogError,
  inputField,
  selectField,
  textareaField,
  openEditor,
  openCaseFinance,
}) {
  let status = 'all',
    currency = '',
    lawyer = '',
    kind = 'all',
    expanded = null;
  const settling = new Set();
  const counted = (n, forms) =>
    n + ' ' + forms[{ one: 0, few: 1, many: 2, other: 2 }[new Intl.PluralRules('uk').select(n)]];
  const user = (id) => state().users.find((u) => u.id === id)?.name || '—';
  const payee = (a) => (a.payeeType === 'external' ? a.payeeName : user(a.lawyerId));
  const writable = (m) => m?.canFinance && m.canWrite !== false;
  const quick = (m, r) =>
    feeSettlementControl({
      matter: m,
      allocation: r.allocation,
      totals: r,
      esc,
      icon,
      money,
      writable: writable(m),
    });
  const filteredRows = () => {
    const words = query().toLocaleLowerCase('uk').trim().split(/\s+/).filter(Boolean);
    return calculationRows(state(), { today: today() }).filter((r) => {
      const text = [
        r.matter.number,
        r.matter.title,
        ...r.matter.clientIds.map((id) => state().clients.find((c) => c.id === id)?.name),
      ]
        .join(' ')
        .toLocaleLowerCase('uk');
      return words.every((w) => text.includes(w));
    });
  };
  const caseLink = (m) =>
    `<button class="table-link calculation-case-link" data-action="open-matter" data-id="${esc(m.id)}"><span>${esc(m.number)} · ${esc(m.title)}</span></button><div class="cell-sub">${m.clientIds.map((id) => esc(state().clients.find((c) => c.id === id)?.name || '—')).join(' · ')}</div>`;
  const action = (label, name, attrs = '', style = '') =>
    button(label, 'calculation-' + name, attrs, style);
  const select = (name, label, options, value) =>
    `<label class="calculation-filter"><span class="sr-only">${label}</span><select aria-label="${label}" data-calculation-filter="${name}">${options.map(([id, title]) => `<option value="${esc(id)}" ${value === id ? 'selected' : ''}>${esc(title)}</option>`).join('')}</select></label>`;
  function totals(rows, type) {
    const groups = new Map();
    const add = (cur, values) => {
      if (!groups.has(cur))
        groups.set(cur, { count: 0, first: 0, second: 0, third: 0, fourth: 0, unknown: 0 });
      const group = groups.get(cur);
      group.count++;
      for (const key of ['first', 'second', 'third', 'fourth'])
        if (values[key] !== null) group[key] += cents(values[key] || 0);
      if (values.first === null) group.unknown++;
    };
    if (type === 'client')
      for (const r of rows)
        add(r.matter.currency, {
          first: r.matter.agreed,
          second: r.paid,
          third: r.remaining == null ? 0 : Math.max(0, r.remaining),
          fourth: r.remaining < 0 ? -r.remaining : 0,
        });
    else
      for (const r of rows)
        add(r.currency, {
          first: r.forecast,
          second: r.earned,
          third: r.transferred,
          fourth: Math.max(0, r.remaining),
        });
    const labels =
      type === 'client'
        ? ['Погоджено', 'Отримано', 'До сплати', 'Переплата']
        : ['Прогноз', 'Нараховано', 'Виплачено', 'Залишок виплат'];
    return groups.size
      ? `<div class="calculation-totals">${[...groups].map(([cur, g]) => `<section class="calculation-total-group"><div class="calculation-total-heading"><strong>${cur}</strong><span>${counted(g.count, type === 'client' ? ['справа', 'справи', 'справ'] : ['домовленість', 'домовленості', 'домовленостей'])}</span></div><dl>${['first', 'second', 'third', 'fourth'].map((key, index) => `<div><dt>${labels[index]}</dt><dd>${money(g[key] / 100, cur)}</dd></div>`).join('')}</dl>${g.unknown ? `<span class="calculation-total-note">Без погодженої суми · ${g.unknown}</span>` : ''}</section>`).join('')}</div>`
      : '';
  }
  function overview() {
    let rows = filteredRows().filter((r) => !currency || r.matter.currency === currency);
    if (status === 'unpaid') rows = rows.filter((r) => r.remaining > 0 && r.paid <= 0);
    if (status === 'partial') rows = rows.filter((r) => r.remaining > 0 && r.paid > 0);
    if (status === 'paid') rows = rows.filter((r) => r.status === 'Оплачено');
    if (status === 'free') rows = rows.filter((r) => r.status === 'Безоплатно');
    if (status === 'overpaid') rows = rows.filter((r) => r.status === 'Переплата');
    if (status === 'overdue') rows = rows.filter((r) => r.overdue);
    if (status === 'unknown') rows = rows.filter((r) => r.matter.agreed == null);
    const controls =
      select(
        'status',
        'Статус оплати',
        [
          ['all', 'Усі оплати'],
          ['unpaid', 'Не оплачено'],
          ['partial', 'Частково'],
          ['paid', 'Оплачено'],
          ['free', 'Безоплатно'],
          ['overpaid', 'Переплата'],
          ['overdue', 'Прострочено'],
          ['unknown', 'Суму не погоджено'],
        ],
        status,
      ) + select('currency', 'Валюта', [['', 'Усі валюти'], ...CURRENCIES.map((c) => [c, c])], currency);
    return (
      totals(rows, 'client') +
      `<section class="panel calculations-panel">${searchToolbar('Знайти справу або клієнта…', `<div class="calculation-filters">${controls}</div>`)}${rows.length ? `<div class="table-wrap"><table class="calculation-table client-calculations"><colgroup><col class="calc-case"><col class="calc-money"><col class="calc-money"><col class="calc-money"><col class="calc-status"><col class="calc-date"><col class="calc-actions"></colgroup><thead><tr><th>Справа / клієнт</th><th class="right">Погоджено</th><th class="right">Отримано</th><th class="right">Залишок</th><th>Статус</th><th class="calculation-last-payment">Остання оплата</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${caseLink(r.matter)}</td><td class="right num">${money(r.matter.agreed, r.matter.currency)}</td><td class="right num">${money(r.paid, r.matter.currency)}</td><td class="right num ${r.overdue ? 'overdue' : ''}">${money(r.remaining, r.matter.currency)}</td><td><span class="badge ${r.overdue ? 'red' : r.status === 'Оплачено' ? 'green' : r.paid > 0 ? 'amber' : ''}">${esc(r.overdue ? 'Прострочено' : r.status)}</span>${r.matter.paymentDueDate ? `<div class="cell-sub">До ${dateLabel(r.matter.paymentDueDate)}</div>` : ''}${r.lastPayment ? `<div class="cell-sub calculation-mobile-detail">Оплата ${dateLabel(r.lastPayment)}</div>` : ''}</td><td class="calculation-last-payment">${r.lastPayment ? dateLabel(r.lastPayment) : '—'}</td><td><div class="calculation-row-actions">${writable(r.matter) ? button(icon('plus') + 'Оплата', 'new-payment', `data-matter="${esc(r.matter.id)}" title="Записати оплату"`, 'calculation-small-button') : ''}${action(icon('chevron'), 'detail', `data-id="${esc(r.matter.id)}" aria-label="Розрахунки справи" title="Розрахунки справи"`, 'icon-btn')}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="inline-empty">За цими умовами справ немає.</p>'}</section>`
    );
  }
  function internal() {
    let rows = filteredRows().flatMap((r) => r.allocations.map((a) => ({ ...a, matter: r.matter })));
    const people = state().users.filter(
      (u) => u.role === 'lawyer' && rows.some((r) => r.allocation.lawyerId === u.id),
    );
    if (currency) rows = rows.filter((r) => r.currency === currency);
    if (lawyer)
      rows = rows.filter((r) =>
        lawyer === 'external' ? r.allocation.payeeType === 'external' : r.allocation.lawyerId === lawyer,
      );
    const filters =
      select(
        'lawyer',
        'Отримувач',
        [['', 'Усі отримувачі'], ...people.map((u) => [u.id, u.name]), ['external', 'Сторонні особи']],
        lawyer,
      ) + select('currency', 'Валюта', [['', 'Усі валюти'], ...CURRENCIES.map((c) => [c, c])], currency);
    return (
      totals(rows, 'internal') +
      `<section class="panel calculations-panel">${searchToolbar('Знайти справу або клієнта…', `<div class="calculation-filters">${filters}</div>`)}${rows.length ? `<div class="table-wrap"><table class="calculation-table internal-calculations"><thead><tr><th>Справа / отримувач</th><th>Домовленість</th><th class="right">Прогноз</th><th class="right">Нараховано</th><th class="right">Виплачено</th><th class="right">Залишок</th><th></th></tr></thead><tbody>${rows.map((r) => `<tr><td>${caseLink(r.matter)}<div class="calculation-payee">${esc(payee(r.allocation))}${r.allocation.payeeType === 'external' ? '<span>Стороння особа</span>' : ''}</div></td><td>${r.allocation.mode === 'percent' ? esc(r.allocation.percent) + '%' : money(r.allocation.amount, r.currency)}<div class="cell-sub">${esc(r.allocation.reason || 'Без примітки')}</div></td><td class="right num">${money(r.forecast, r.currency)}</td><td class="right num">${money(r.earned, r.currency)}<div class="cell-sub calculation-mobile-detail">Прогноз ${money(r.forecast, r.currency)}</div></td><td class="right num">${money(r.transferred, r.currency)}</td><td class="right num">${money(r.remaining, r.currency)}${r.remaining < 0 ? '<div class="cell-sub">Аванс / переплата</div>' : ''}</td><td><div class="calculation-row-actions">${quick(r.matter, r)}${writable(r.matter) ? action(icon('plus') + (r.allocation.lawyerId === state().actor.id ? 'Отримав' : 'Виплата'), 'pay', `data-id="${esc(r.matter.id)}" data-allocation="${esc(r.allocation.id)}"`, 'calculation-small-button') : ''}${action(icon('chevron'), 'detail', `data-id="${esc(r.matter.id)}" aria-label="Деталі взаєморозрахунків"`, 'icon-btn')}</div></td></tr>`).join('')}</tbody></table></div>` : '<div class="calculation-empty"><h3>Домовленостей ще немає</h3><p>Додайте частку юриста або винагороду сторонній особі.</p>' + action(icon('plus') + 'Домовленість', 'allocation', '', 'primary') + '</div>'}</section>`
    );
  }
  function allocationPanel(m) {
    if (!m.canFinance) return '';
    const row = calculationRows(state(), { today: today() }).find((r) => r.matter.id === m.id),
      allocations = row?.allocations || [],
      transfers = m.feeTransfers || [];
    return `<section class="panel case-fees-panel"><div class="panel-title"><h3>Частки й виплати</h3>${writable(m) ? action(icon('plus') + 'Домовленість', 'allocation', `data-id="${esc(m.id)}"`) : ''}</div>${allocations.length ? `<div class="table-wrap"><table class="calculation-table"><thead><tr><th>Отримувач</th><th>Частка / сума</th><th class="right">Прогноз</th><th class="right">Нараховано</th><th class="right">Виплачено</th><th class="right">Залишок</th><th></th></tr></thead><tbody>${allocations.map((r) => `<tr><td>${esc(payee(r.allocation))}<div class="cell-sub">${esc(r.allocation.reason || '')}</div></td><td>${r.allocation.mode === 'percent' ? esc(r.allocation.percent) + '%' : money(r.allocation.amount, r.currency)}</td><td class="right num">${money(r.forecast, r.currency)}</td><td class="right num">${money(r.earned, r.currency)}<div class="cell-sub calculation-mobile-detail">Прогноз ${money(r.forecast, r.currency)}</div></td><td class="right num">${money(r.transferred, r.currency)}</td><td class="right num">${money(r.remaining, r.currency)}</td><td><div class="calculation-row-actions">${quick(m, r)}${writable(m) ? action(icon('plus'), 'pay', `data-id="${esc(m.id)}" data-allocation="${esc(r.allocation.id)}" aria-label="Записати виплату" title="Записати виплату"`, 'icon-btn') + action(icon('edit'), 'allocation', `data-id="${esc(m.id)}" data-allocation="${esc(r.allocation.id)}" aria-label="Редагувати домовленість" title="Редагувати домовленість"`, 'icon-btn') : ''}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="inline-empty">Частки й інші виплати за цією справою не визначені.</p>'}<div data-fee-editor-host="${esc(m.id)}"></div>${
      transfers.length
        ? `<details class="calculation-transfer-history"><summary>Історія виплат · ${transfers.length}</summary><div class="table-wrap"><table class="calculation-table"><thead><tr><th>Дата</th><th>Отримувач</th><th>Підстава</th><th class="right">Сума</th><th></th></tr></thead><tbody>${[
            ...transfers,
          ]
            .reverse()
            .map(
              (t) =>
                `<tr class="${t.voidedAt ? 'transfer-voided' : ''}"><td>${dateLabel(t.date)}</td><td>${esc(payee(m.feeAllocations.find((a) => a.id === t.allocationId)))}</td><td>${esc(t.note || '—')}${t.voidedAt ? '<div class="cell-sub">Запис скасовано</div>' : ''}</td><td class="right num">${money(t.amount, t.currency)}</td><td>${!t.voidedAt && writable(m) ? action(icon('restore'), 'void', `data-id="${esc(m.id)}" data-transfer="${esc(t.id)}" aria-label="Скасувати помилкову виплату" title="Скасувати помилкову виплату"`, 'icon-btn') : ''}</td></tr>`,
            )
            .join('')}</tbody></table></div></details>`
        : ''
    }</section>`;
  }
  const formFooter = () =>
    button('Скасувати', 'close-modal') +
    '<button type="submit" class="btn primary" form="calculation-form">Зберегти</button>';
  function bindForm(form, onSubmit) {
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.reportValidity() || form.dataset.saving) return;
      form.dataset.saving = 'true';
      const submit = document.querySelector('[form=calculation-form]');
      submit.disabled = true;
      try {
        await onSubmit(Object.fromEntries(new FormData(form)));
        closeModal(true);
        refresh();
      } catch (error) {
        dialogError(error);
      } finally {
        delete form.dataset.saving;
        submit.disabled = false;
      }
    });
  }
  function displayForm(title, body, matterId) {
    const host = document.querySelector('[data-fee-editor-host]');
    if (host && host.dataset.feeEditorHost === matterId) {
      host.innerHTML = `<div class="calculation-inline-editor"><h4>${esc(title)}</h4>${body}<div class="actions section-gap">${action('Скасувати', 'cancel-inline')}<button type="submit" class="btn primary" form="calculation-form">Зберегти</button></div></div>`;
      host.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else showModal(title, body, formFooter());
  }
  function openAllocation(matterId = '', allocationId = '') {
    const s = state(),
      m = s.matters.find((m) => m.id === matterId && writable(m)),
      a = m?.feeAllocations?.find((a) => a.id === allocationId) || {};
    if (matterId && !m) return;
    const lawyers = m
        ? s.users.filter(
            (u) => u.role === 'lawyer' && (m.memberIds.includes(u.id) || a.lawyerId === u.id),
          )
        : [],
      advocates = m ? s.users.filter((u) => u.role === 'leader' && m.memberIds.includes(u.id)) : [];
    const context = m
      ? `<div class="calculation-form-context">${esc(m.number)} · ${esc(m.title)}</div><input type="hidden" name="matterId" value="${esc(m.id)}">`
      : hearingMatterPicker(s, '', esc, { financial: true, repeat: false, context: 'bills' });
    displayForm(
      allocationId ? 'Домовленість про виплату' : 'Нова домовленість',
      `<form id="calculation-form"><div class="form-grid">${context}${selectField(
        'payeeType',
        'Отримувач',
        [
          ['lawyer', 'Юрист справи'],
          ['external', 'Стороння особа'],
        ],
        a.payeeType || 'lawyer',
      )}${selectField('advocateId', 'Відповідальний адвокат', [['', 'Не зазначено'], ...advocates.map((u) => [u.id, u.name])], a.advocateId || advocates[0]?.id || '')}${selectField('lawyerId', 'Юрист', [['', 'Оберіть юриста'], ...lawyers.map((u) => [u.id, u.name])], a.lawyerId || '')}${inputField('payeeName', 'ПІБ / назва отримувача', a.payeeName || '', 'text', true, '', 'maxlength="160"')}${selectField(
        'mode',
        'Спосіб розрахунку',
        [
          ['percent', 'Відсоток гонорару'],
          ['fixed', 'Фіксована сума'],
        ],
        a.mode || 'percent',
      )}${inputField('percent', 'Відсоток', a.percent || '', 'number', false, '', 'min="0.01" max="100" step="0.01"')}${inputField('amount', 'Сума', a.amount || '', 'number', false, '', 'min="0.01" step="0.01"')}${selectField('currency', 'Валюта', CURRENCIES, a.currency || m?.currency || 'UAH')}${textareaField('reason', 'Підстава / примітка', a.reason || '')}<p class="field full calculation-form-note" id="allocation-explanation"></p></div></form>`,
      m?.id,
    );
    const form = document.querySelector('#calculation-form');
    let current = m,
      version = m?.version;
    const update = () => {
      const external = form.elements.payeeType.value === 'external',
        fixed = form.elements.mode.value === 'fixed';
      for (const [name, visible, required] of [
        ['lawyerId', !external, true],
        ['payeeName', external, true],
        ['percent', !fixed, true],
        ['amount', fixed, true],
        ['currency', fixed, true],
      ]) {
        const el = form.elements[name];
        el.closest('.field').hidden = !visible;
        el.required = visible && required;
        el.disabled = !visible;
      }
      if (!fixed) form.elements.currency.value = current?.currency || 'UAH';
      document.querySelector('#allocation-explanation').textContent = fixed
        ? 'Фіксована сума стає зобов’язанням після збереження домовленості.'
        : 'Прогноз рахується від погодженого гонорару. Підтверджене нарахування — від фактично отриманих оплат за вирахуванням повернень.';
    };
    if (!m) {
      wireHearingMatterPicker(form, s, esc, { financial: true, repeat: false, context: 'bills' });
      form.elements.matterId.addEventListener('change', () => {
        current = s.matters.find((m) => m.id === form.elements.matterId.value);
        version = current?.version;
        form.elements.lawyerId.innerHTML =
          '<option value="">Оберіть юриста</option>' +
          s.users
            .filter((u) => u.role === 'lawyer' && current?.memberIds.includes(u.id))
            .map((u) => `<option value="${esc(u.id)}">${esc(u.name)}</option>`)
            .join('');
        form.elements.advocateId.innerHTML =
          '<option value="">Не зазначено</option>' +
          s.users
            .filter((u) => u.role === 'leader' && current?.memberIds.includes(u.id))
            .map((u) => `<option value="${esc(u.id)}">${esc(u.name)}</option>`)
            .join('');
        update();
      });
    }
    form.addEventListener('change', update);
    update();
    bindForm(form, async (data) => {
      if (!current) throw Error('Оберіть справу.');
      await command({
        type: 'setFeeAllocation',
        id: current.id,
        version,
        data: {
          ...data,
          currency: data.currency || current.currency,
          allocationId: allocationId || undefined,
        },
      });
    });
  }
  function openTransfer(matterId, allocationId) {
    const m = state().matters.find((m) => m.id === matterId && writable(m)),
      a = m?.feeAllocations?.find((a) => a.id === allocationId);
    if (!a) return;
    const totals = calculationRows(state())
      .find((r) => r.matter.id === m.id)
      .allocations.find((r) => r.allocation.id === a.id);
    displayForm(
      'Записати фактичну виплату',
      `<form id="calculation-form"><div class="calculation-form-context">${esc(m.number)} · ${esc(payee(a))}</div><div class="form-grid">${inputField('date', 'Дата виплати', today(), 'date', false, '', 'required')}${inputField('amount', 'Сума · ' + a.currency, totals.remaining > 0 ? totals.remaining : '', 'number', false, '', 'min="0.01" step="0.01" required')}${textareaField('note', 'Підстава / примітка', '')}</div><p class="calculation-form-note">Нараховано ${money(totals.earned, a.currency)}, виплачено ${money(totals.transferred, a.currency)}. Виплата понад нараховане відображатиметься як аванс.</p></form>`,
      m.id,
    );
    bindForm(document.querySelector('#calculation-form'), (data) =>
      command({
        type: 'recordFeeTransfer',
        id: m.id,
        version: m.version,
        data: { ...data, allocationId },
      }),
    );
  }
  function openTerms(matterId) {
    const m = state().matters.find((m) => m.id === matterId && writable(m));
    if (!m) return;
    const currencyLocked = currencyHistoryLocked(state(), m);
    showModal(
      'Умови розрахунків',
      `<form id="calculation-form"><div class="calculation-form-context">${esc(m.number)} · ${esc(m.title)}</div><div class="form-grid">${inputField('agreed', 'Погоджена сума', m.agreed ?? '', 'number', false, '', 'min="0" step="0.01"')}${selectField('currency', 'Валюта погодженої суми', CURRENCY_OPTIONS, m.currency)}${inputField('rate', 'Ставка за годину', m.rate ?? '', 'number', false, '', 'min="0" step="0.01"')}${inputField('paymentDueDate', 'Строк оплати', m.paymentDueDate || '', 'date')}</div></form>`,
      formFooter(),
    );
    const form = document.querySelector('#calculation-form');
    form.elements.currency.disabled = !!currencyLocked;
    if (currencyLocked)
      form.elements.currency.title =
        'Валюту справи з фінансовими записами не змінюємо. Оплату можна внести в іншій валюті з курсом.';
    bindForm(form, (data) =>
      command({
        type: 'save',
        table: 'matters',
        id: m.id,
        version: m.version,
        data: {
          ...data,
          currency: data.currency || m.currency,
          agreed: data.agreed === '' ? null : Number(data.agreed),
          rate: data.rate === '' ? null : Number(data.rate),
        },
      }),
    );
  }
  function details(matterId) {
    return openCaseFinance(matterId);
  }
  function detailPanel() {
    const m = state().matters.find((m) => m.id === expanded && m.canFinance);
    if (!m) return '';
    const payments = state()
      .payments.filter((p) => p.matterId === m.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="calculation-detail"><div class="calculation-detail-heading"><div><h3>${esc(m.number)} · ${esc(m.title)}</h3><span class="small muted">${esc(m.balance.status)}</span></div><div class="actions">${writable(m) ? action(icon('edit') + 'Умови', 'terms', `data-id="${esc(m.id)}"`) : ''}${action(icon('close'), 'detail', `data-id="${esc(m.id)}" aria-label="Закрити деталі"`, 'icon-btn')}</div></div>${allocationPanel(m)}<section class="panel section-gap"><div class="panel-title"><h3>Оплати клієнта</h3>${writable(m) ? button(icon('plus') + 'Оплата', 'new-payment', `data-matter="${esc(m.id)}"`) : ''}</div>${payments.length ? `<div class="table-wrap"><table class="calculation-table"><thead><tr><th>Дата</th><th>Операція</th><th>Підстава</th><th class="right">Сума</th><th class="right">У валюті справи</th><th></th></tr></thead><tbody>${payments.map((p) => `<tr><td>${dateLabel(p.date)}</td><td>${p.kind === 'refund' ? 'Повернення' : 'Оплата'}</td><td>${esc(p.description || '—')}${p.fxLegacyCorrection ? '<span class="small muted">Суму зарахування змінено в попередній версії. Перевірте валютні дані.</span>' : ''}</td><td class="right num">${p.kind === 'refund' ? '−' : ''}${money(p.amount, p.currency)}</td><td class="right num">${p.kind === 'refund' ? '−' : ''}${money(p.caseAmount ?? p.amount, m.currency)}</td><td>${writable(m) ? button(icon('edit'), 'edit', `data-table="payments" data-id="${esc(p.id)}" aria-label="Редагувати оплату"`, 'icon-btn') : ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="inline-empty">Оплат ще не записано.</p>'}</section></div>`;
  }
  function wire() {
    document.querySelectorAll('[data-calculation-filter]').forEach((el) =>
      el.addEventListener('change', () => {
        if (el.dataset.calculationFilter === 'status') status = el.value;
        if (el.dataset.calculationFilter === 'currency') currency = el.value;
        if (el.dataset.calculationFilter === 'lawyer') lawyer = el.value;
        expanded = null;
        refresh();
      }),
    );
  }
  async function handle(name, data, element) {
    if (!name.startsWith('calculation-')) return false;
    const action = name.slice(12);
    if (action === 'settle') {
      const key = data.id + ':' + data.allocation,
        m = state().matters.find((m) => m.id === data.id && writable(m));
      if (!m || settling.has(key)) return true;
      settling.add(key);
      if (element) element.disabled = true;
      try {
        await command({
          type: 'settleFeeAllocation',
          id: m.id,
          version: m.version,
          data: { allocationId: data.allocation },
        });
        refresh();
      } finally {
        settling.delete(key);
        if (element?.isConnected) element.disabled = false;
      }
    }
    if (action === 'allocation') {
      const host = document.querySelector('[data-fee-editor-host]');
      if (data.id && host?.dataset.feeEditorHost !== data.id) {
        await openCaseFinance(data.id);
        openAllocation(data.id, data.allocation);
      } else openAllocation(data.id, data.allocation);
    }
    if (action === 'pay') openTransfer(data.id, data.allocation);
    if (action === 'terms') openTerms(data.id);
    if (action === 'detail') await details(data.id);
    if (action === 'cancel-inline') document.querySelector('[data-fee-editor-host]')?.replaceChildren();
    if (action === 'document-kind') {
      kind = data.kind;
      refresh();
    }
    if (action === 'void') {
      const m = state().matters.find((m) => m.id === data.id && writable(m));
      if (
        m &&
        confirm(
          'Скасувати помилкову виплату? Запис залишиться в історії, але не враховуватиметься в розрахунках.',
        )
      ) {
        await command({
          type: 'voidFeeTransfer',
          id: m.id,
          version: m.version,
          data: { transferId: data.transfer },
        });
        refresh();
      }
    }
    return true;
  }
  return {
    overview,
    internal,
    allocationPanel,
    detailPanel,
    wire,
    handle,
    kind: () => kind,
    documentTabs: () =>
      `<div class="calculation-document-tabs" role="group" aria-label="Вид документа">${[
        ['all', 'Усі документи'],
        ['invoice', 'Рахунки'],
        ['act', 'Акти'],
      ]
        .map(([id, label]) =>
          action(
            label,
            'document-kind',
            `data-kind="${id}" aria-pressed="${kind === id}"`,
            kind === id ? 'active' : '',
          ),
        )
        .join('')}</div>`,
    reset() {
      status = 'all';
      currency = '';
      lawyer = '';
      kind = 'all';
      expanded = null;
    },
  };
}
