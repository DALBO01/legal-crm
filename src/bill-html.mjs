import { amountInWords } from './amount-words.mjs';
import { lineAmount, hoursLabel } from './billing-math.mjs';
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export function billHTML(b, entity, client, matter) {
  const f = b.frozen || {
    entity,
    client,
    matter,
    lines: b.lines,
    contract: b.contract,
    template: b.kind === 'invoice' ? entity.invoiceTemplate : entity.actTemplate,
    footer: entity.footer,
  };
  const money = (n) =>
    Number(n).toLocaleString('uk-UA', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const calculation = f.calculation || {
    mode: b.calculationMode,
    rate: b.rate,
    amount: b.amount,
    services: b.services,
    distributeHours: b.distributeHours,
  };
  const services = calculation.services || [];
  const calculationHTML =
    calculation.mode === 'total'
      ? `<h2>Послуги</h2>${calculation.distributeHours ? `<table class="service-hours"><thead><tr><th>№</th><th>Послуга</th><th>Години</th></tr></thead><tbody>${services.map((service, index) => `<tr><td>${index + 1}</td><td>${esc(service.description)}</td><td class="num">${esc(hoursLabel(service.hours * calculation.rate, calculation.rate))}</td></tr>`).join('')}</tbody></table>` : `<ol class="services">${services.map((service) => `<li>${esc(service.description)}</li>`).join('')}</ol>`}<table class="global-calculation"><thead><tr><th>Ставка за 1 годину, ${esc(b.currency)}</th><th>Загальна сума, ${esc(b.currency)}</th><th>Кількість годин</th></tr></thead><tbody><tr><td class="num">${money(calculation.rate)}</td><td class="num">${money(calculation.amount)}</td><td class="num">${esc(hoursLabel(calculation.amount, calculation.rate))}</td></tr></tbody></table>`
      : `<table><thead><tr><th>№</th><th>Послуга</th><th>Години</th><th>Ставка за 1 годину, ${esc(b.currency)}</th><th>Сума, ${esc(b.currency)}</th></tr></thead><tbody>${f.lines.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.description)}</td><td class="num">${esc(hoursLabel(lineAmount(x), x.rate))}</td><td class="num">${money(x.rate)}</td><td class="num">${money(lineAmount(x))}</td></tr>`).join('')}</tbody></table>`;
  return `<!doctype html><html lang="uk"><head><meta charset="utf-8"><title>${esc(b.number || 'Чернетка')}</title><style>body{font:14px Arial,sans-serif;color:#111;margin:45px}h1{font-size:22px;text-align:center;margin:30px 0}h2{font-size:15px;margin-top:24px}p{line-height:1.6}table{width:100%;border-collapse:collapse;margin:24px 0}th,td{border:1px solid #999;padding:10px;text-align:left}td.num{text-align:right;white-space:nowrap}tr,li{break-inside:avoid}.services{padding-left:23px;line-height:1.7}.total{text-align:right;font-weight:bold;line-height:1.7}.amount-words{font-weight:normal;overflow-wrap:anywhere}.muted{color:#666}.sign{margin-top:55px;display:flex;justify-content:space-between}header{border-bottom:2px solid #1f4b7c;padding-bottom:18px}</style></head><body><header><strong>${esc(f.entity.name)}</strong><p>Ідентифікатор: ${esc(f.entity.taxId)}<br>IBAN: ${esc(f.entity.iban)}<br>${f.entity.bankName ? 'Банк: ' + esc(f.entity.bankName) + '<br>' : ''}${esc(f.entity.address)}</p></header><h1>${esc(f.template)} ${b.number ? '№ ' + esc(b.number) : '— ЧЕРНЕТКА'}</h1><p>Дата: ${esc(b.date)}<br>Замовник: <strong>${esc(f.client.name)}</strong><br>Ідентифікатор замовника: ${esc(f.client.taxId || '—')}<br>Договір: ${esc(f.contract || '—')}<br>Справа: ${esc(f.matter.number)} · ${esc(f.matter.title)}${b.period ? '<br>Період послуг: ' + esc(b.period) : ''}</p>${calculationHTML}<p class="total">Разом: ${money(b.total)} ${esc(b.currency)} <span class="amount-words">(${esc(amountInWords(b.total, b.currency))})</span></p><p>${esc(f.footer)}</p><div class="sign"><span>Виконавець: ${esc(f.entity.signatory)}<br><br>_____________________</span>${b.kind === 'act' ? '<span>Замовник<br><br>_____________________</span>' : ''}</div>${b.status !== 'Затверджено' ? '<p class="muted">Проєкт документа. Не затверджено.</p>' : ''}</body></html>`;
}
