import { settlementPreview } from '../src/calculations.mjs';
export function feeSettlementControl({ matter, allocation, totals, esc, icon, money, writable }) {
  const preview = settlementPreview(totals),
    complete = preview.complete,
    available = preview.remaining > 0;
  const title = complete
    ? 'Нараховану частку від оплаченого клієнтом уже отримано'
    : available
      ? 'Підтвердити отримання залишку ' +
        money(preview.remaining, totals.currency) +
        ' від оплаченого клієнтом сьогодні'
      : 'Нарахованого залишку ще немає. Іншу суму або аванс можна записати окремо.';
  return `<button type="button" class="fee-settlement-check ${complete ? 'is-settled' : ''}" data-action="calculation-settle" data-id="${esc(matter.id)}" data-allocation="${esc(allocation.id)}" aria-label="${esc(title)}" title="${esc(title)}" aria-pressed="${complete}" ${!available || !writable ? 'disabled' : ''}><span class="fee-check-box">${icon('check')}</span><span class="fee-check-label">${complete ? 'Розраховано' : 'Розрахунок'}</span></button>`;
}
