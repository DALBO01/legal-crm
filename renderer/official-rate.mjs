// A response may arrive after the user typed a rate, changed date/currency
// or switched forms. Only the active, untouched quote can populate the input.
export function officialPaymentRate({ form, api, matter, money, esc, existing }) {
  const { currency, exchangeRate: rate, amount, date, matterId } = form.elements;
  const field = rate.closest('.field'),
    label = field.querySelector('label');
  const preview = form.querySelector('#payment-exchange-preview');
  const hint = document.createElement('span');
  hint.className = 'hint automatic-rate-hint';
  hint.role = 'status';
  field.append(hint);
  let last = '',
    serial = 0,
    timer,
    manual = Boolean(rate.value),
    recorded = manual && existing;
  function paint() {
    const m = matter(matterId.value);
    const value = Number(amount.value) * Number(rate.value);
    preview.innerHTML = preview.hidden
      ? ''
      : `<span class="calculation-preview-label">У рахунок гонорару</span><strong>${value > 0 ? esc(money(value, m.currency)) : '—'}</strong>`;
  }
  function update(event) {
    const m = matter(matterId.value),
      from = currency.value,
      to = m?.currency,
      day = date.value;
    const different = !!to && from !== to;
    field.hidden = !different;
    rate.disabled = !different;
    rate.required = different;
    preview.hidden = !different;
    label.textContent = 'Курс · 1 ' + from + ' у ' + (to || 'валюті справи');
    const key = different ? [matterId.value, from, to, day].join('|') : '';
    if (event?.target === rate) {
      serial++;
      clearTimeout(timer);
      manual = true;
      recorded = false;
      hint.textContent = 'Введено вручну';
      paint();
      return;
    }
    if (key === last) {
      paint();
      return;
    }
    const before = last;
    last = key;
    clearTimeout(timer);
    const ticket = ++serial;
    if (!manual) rate.value = '';
    if (before && before.split('|').slice(0, 3).join('|') !== key.split('|').slice(0, 3).join('|')) {
      rate.value = '';
      manual = false;
      recorded = false;
    }
    paint();
    if (!different) return;
    if (manual) {
      hint.textContent = recorded ? 'Збережений курс операції' : 'Введено вручну';
      return;
    }
    if (!day) {
      hint.textContent = 'Оберіть дату платежу';
      return;
    }
    hint.textContent = 'Завантажуємо курс НБУ…';
    timer = setTimeout(async () => {
      if (!form.isConnected || ticket !== serial || manual) return;
      try {
        const value = await api('officialRate', { day, from, to });
        if (ticket !== serial || manual || !form.isConnected || rate.value) return;
        if (!(value?.rate > 0) || value.day !== day || value.from !== from || value.to !== to)
          throw Error();
        rate.value = String(value.rate);
        hint.textContent = 'НБУ на ' + day.split('-').reverse().join('.') + ' · можна змінити';
        paint();
      } catch {
        if (ticket === serial && !manual && form.isConnected)
          hint.textContent = 'Курс НБУ недоступний. Введіть вручну.';
      }
    }, 220);
  }
  form.addEventListener('input', update);
  form.addEventListener('change', update);
  update();
}
