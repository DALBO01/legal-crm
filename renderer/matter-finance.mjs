import { allocationTotals, CURRENCY_OPTIONS, currencyHistoryLocked } from '../src/calculations.mjs';
import { feeSettlementControl } from './fee-settlement.mjs';
// Direct case finance actions use the existing domain commands and permissions.
export function createMatterFinance({
  state,
  command,
  esc,
  button,
  icon,
  money,
  dateLabel,
  today,
  openEditor,
  refresh,
  reload,
}) {
  let editing = null,
    error = '',
    draft = null,
    busy = false,
    baseVersion = null,
    conflict = false;
  const writable = (m) =>
    m?.canFinance && m.canWrite !== false && state()?.permissions.modules.includes('bills');
  const sharesSummary = (m) =>
    (m.feeAllocations || []).length
      ? `<div class="case-share-summary">${m.feeAllocations
          .slice(0, 3)
          .map((a) => {
            const totals = allocationTotals(m, a, m.balance.paid),
              name =
                a.payeeType === 'external'
                  ? a.payeeName
                  : state().users.find((u) => u.id === a.lawyerId)?.name || 'Юрист';
            return `<div class="case-share-row"><button class="case-share-info" type="button" data-action="calculation-allocation" data-id="${esc(m.id)}" data-allocation="${esc(a.id)}" ${!writable(m) ? 'disabled' : ''}><span>${esc(name)}</span><strong>${a.mode === 'percent' ? esc(a.percent) + '%' : money(a.amount, a.currency)}</strong><small>Залишок ${money(totals.remaining, a.currency)}</small></button>${feeSettlementControl({ matter: m, allocation: a, totals, esc, icon, money, writable: writable(m) })}</div>`;
          })
          .join('')}</div>`
      : '';
  const controls = (m) =>
    writable(m)
      ? `<div class="case-finance-actions">${button(icon('plus') + 'Записати оплату', 'new-payment', `data-matter="${esc(m.id)}"`, 'primary')}${button(icon('bill') + 'Рахунок і акт', 'new-bill', `data-matter="${esc(m.id)}"`)}${button(icon('plus') + 'Частка', 'calculation-allocation', `data-id="${esc(m.id)}"`)}</div>`
      : '';
  const fields = (m) =>
    `<form class="case-finance-form" data-finance-form="${esc(m.id)}" data-version="${baseVersion ?? m.version}"><label class="case-finance-currency"><span>Валюта сум</span><select name="currency" aria-label="Валюта погодженої суми" ${currencyHistoryLocked(state(), m) ? 'disabled' : ''}>${CURRENCY_OPTIONS.map(([code, label]) => `<option value="${code}" ${(draft?.currency || m.currency) === code ? 'selected' : ''}>${label}</option>`).join('')}</select></label>${currencyHistoryLocked(state(), m) ? '<p class="case-finance-currency-note">Є оплати, виплати, рахунки або облік часу. Для зміни валюти потрібен перерахунок записів. Оплату в іншій валюті можна внести з курсом.</p>' : ''}<div class="case-finance-fields">${[
      ['agreed', 'Погоджено'],
      ['quoted', 'Озвучено'],
      ['rate', 'Ставка за годину'],
    ]
      .map(
        ([name, label]) =>
          `<label>${label}<span class="case-money-input"><input type="number" name="${name}" value="${esc(draft?.[name] ?? m[name] ?? '')}" min="0" step="0.01" inputmode="decimal" aria-label="${label}"><span data-case-money-currency>${esc(draft?.currency || m.currency || 'UAH')}</span></span></label>`,
      )
      .join(
        '',
      )}</div><p class="case-finance-feedback" role="alert">${esc(error)}</p>${conflict ? `<div class="case-finance-conflict"><p>Зараз погоджено ${money(m.agreed, m.currency)}, озвучено ${money(m.quoted, m.currency)}, ставка ${money(m.rate, m.currency)}.</p><button class="btn" type="button" data-case-finance="use-current">Прийняти поточні</button><button class="btn" type="button" data-case-finance="retry">Застосувати мій ввід</button></div>` : ''}<div class="actions"><button class="btn primary" type="submit" ${busy ? 'disabled' : ''}>${busy ? 'Зберігаємо…' : 'Зберегти'}</button><button class="btn" type="button" data-case-finance="cancel" ${busy ? 'disabled' : ''}>Скасувати</button></div></form>`;
  function summary(m) {
    if (!m.canFinance) return '';
    const edit = editing === m.id && writable(m),
      contract = m.resolvedContract || {};
    return `<section class="panel case-finance-panel" data-finance-id="${esc(m.id)}"><div class="panel-title"><h3>Розрахунки</h3>${writable(m) && !edit ? `<button class="icon-btn" type="button" data-case-finance="edit" data-id="${esc(m.id)}" title="Змінити погоджену суму та ставку" aria-label="Змінити погоджену суму та ставку">${icon('edit')}</button>` : ''}</div><div class="panel-body">${edit ? fields(m) : `<dl class="case-finance-totals"><div><dt>Погоджено</dt><dd>${money(m.agreed, m.currency)}</dd></div><div><dt>Оплачено</dt><dd>${money(m.balance.paid, m.currency)}</dd></div><div class="case-balance"><dt>Залишок</dt><dd>${money(m.balance.remaining, m.currency)}</dd></div></dl><div class="case-finance-state">${esc(m.balance.status)}</div><div class="case-finance-secondary"><span>Ставка / год <strong>${money(m.rate, m.currency)}</strong></span>${m.quoted !== null && m.quoted !== undefined ? `<span>Озвучено <strong>${money(m.quoted, m.currency)}</strong></span>` : ''}</div>${sharesSummary(m)}${controls(m)}`}${contract.number || contract.date ? `<div class="case-contract"><span>${contract.mode === 'client' ? 'Рамковий договір' : 'Договір по справі'}</span><strong>${esc(contract.number || 'Без номера')}</strong>${contract.date ? `<span>${dateLabel(contract.date)}</span>` : ''}${contract.path ? button(icon('folder') + 'Відкрити', 'open-link', `data-table="contracts" data-id="${esc(m.id)}"`, 'link') : ''}</div>` : ''}</div></section>`;
  }
  function panel(m) {
    const rows = state()
      .payments.filter((p) => p.matterId === m.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    return `<div class="case-finance-workspace">${summary(m)}<section class="panel case-payment-panel"><div class="panel-title"><h3>Оплати й повернення</h3></div>${rows.length ? `<table><thead><tr><th>Дата</th><th>Запис</th><th>Примітка</th><th class="right">Сума</th><th></th></tr></thead><tbody>${rows.map((p) => `<tr><td>${dateLabel(p.date)}</td><td>${p.kind === 'refund' ? 'Повернення' : 'Оплата'}</td><td>${esc(p.description || '—')}</td><td class="right num">${p.kind === 'refund' ? '−' : ''}${money(p.amount, p.currency)}</td><td>${writable(m) ? button(icon('edit'), 'edit', `data-table="payments" data-id="${esc(p.id)}" title="Редагувати оплату" aria-label="Редагувати оплату"`, 'icon-btn') : ''}</td></tr>`).join('')}</tbody></table>` : '<div class="inline-empty">Оплат ще не записано.</div>'}</section></div>`;
  }
  function wire() {
    const workspace = document.querySelector('#workspace');
    if (!workspace || workspace.dataset.financeWired) return;
    workspace.dataset.financeWired = 'true';
    workspace.addEventListener('click', (event) => {
      const target = event.target.closest('[data-case-finance]');
      if (!target || busy) return;
      if (target.dataset.caseFinance === 'retry') {
        const m = state().matters.find((x) => x.id === editing);
        if (!writable(m)) return;
        baseVersion = m.version;
        conflict = false;
        error = '';
        refresh();
        document.querySelector('[data-finance-form]')?.requestSubmit();
        return;
      }
      if (target.dataset.caseFinance === 'use-current') {
        const m = state().matters.find((x) => x.id === editing);
        if (!m) return;
        draft = {
          quoted: m.quoted ?? '',
          agreed: m.agreed ?? '',
          rate: m.rate ?? '',
          currency: m.currency || 'UAH',
        };
        baseVersion = m.version;
        conflict = false;
        error = '';
        refresh();
        return;
      }
      if (target.dataset.caseFinance === 'cancel') {
        editing = null;
        draft = null;
        error = '';
        refresh();
        return;
      }
      const m = state().matters.find((x) => x.id === target.dataset.id);
      if (!writable(m)) return;
      editing = m.id;
      baseVersion = m.version;
      conflict = false;
      draft = {
        quoted: m.quoted ?? '',
        agreed: m.agreed ?? '',
        rate: m.rate ?? '',
        currency: m.currency || 'UAH',
      };
      error = '';
      refresh();
      document.querySelector('[data-finance-form] [name=agreed]')?.focus();
    });
    workspace.addEventListener('input', (event) => {
      const form = event.target.closest('[data-finance-form]');
      if (form && draft && event.target.name in draft) {
        draft[event.target.name] = event.target.value;
        if (event.target.name === 'currency')
          form
            .querySelectorAll('[data-case-money-currency]')
            .forEach((el) => (el.textContent = event.target.value));
      }
    });
    workspace.addEventListener('submit', async (event) => {
      const form = event.target.closest('[data-finance-form]');
      if (!form) return;
      event.preventDefault();
      const m = state().matters.find((x) => x.id === form.dataset.financeForm);
      if (busy || !writable(m) || !form.reportValidity()) return;
      const data = {
        ...Object.fromEntries(
          ['quoted', 'agreed', 'rate'].map((name) => [
            name,
            form.elements[name].value === '' ? null : Number(form.elements[name].value),
          ]),
        ),
        currency: form.elements.currency.value,
      };
      busy = true;
      error = '';
      for (const b of form.querySelectorAll('button')) b.disabled = true;
      try {
        await command({
          type: 'save',
          table: 'matters',
          id: m.id,
          version: Number(form.dataset.version),
          data,
        });
        editing = null;
        draft = null;
      } catch (e) {
        if (e.code === 'VERSION') {
          await reload?.();
          conflict = true;
        }
        error =
          e.code === 'VERSION'
            ? 'Справа змінилася. Оновіть дані перед збереженням суми. Ваш ввід залишився у формі.'
            : e.message;
      } finally {
        busy = false;
        refresh();
      }
    });
  }
  function beforeNavigate() {
    if (!editing || !draft) return true;
    const m = state()?.matters.find((x) => x.id === editing);
    const changed =
      m &&
      ['quoted', 'agreed', 'rate', 'currency'].some(
        (name) => String(draft[name]) !== String(m[name] ?? ''),
      );
    if (changed && !window.confirm('Суми ще не збережено. Залишити редагування?')) return false;
    editing = null;
    draft = null;
    error = '';
    return true;
  }
  return {
    summary,
    panel,
    wire,
    beforeNavigate,
    reset() {
      editing = null;
      draft = null;
      error = '';
      busy = false;
      baseVersion = null;
      conflict = false;
    },
  };
}
