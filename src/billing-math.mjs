export const roundMoney = (value) => Math.round(Number(value) * 100) / 100;
export const lineAmount = (line) =>
  Object.hasOwn(line, 'amount')
    ? roundMoney(line.amount)
    : roundMoney(Number(line.hours) * Number(line.rate));
export function hoursLabel(amount, rate) {
  amount = roundMoney(amount);
  rate = Number(rate);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(rate) || rate <= 0) return '—';
  const hours = amount / rate;
  for (let digits = 2; digits <= 12; digits++) {
    const shown = Number(hours.toFixed(digits));
    if (roundMoney(shown * rate) === amount)
      return shown.toLocaleString('uk-UA', { maximumFractionDigits: digits });
  }
  return hours.toLocaleString('uk-UA', { maximumSignificantDigits: 17 });
}
// Fixed hours consume part of the one total; the remaining cents are shared automatically.
export function allocateServiceHours(services, amount, rate) {
  rate = Number(rate);
  const cents = Math.round(Number(amount) * 100);
  if (!Number.isSafeInteger(cents) || cents < 0 || !Number.isFinite(rate) || rate <= 0)
    throw new RangeError('Перевірте загальну суму та ставку.');
  if (!services.length) throw new RangeError('Додайте хоча б одну послугу.');
  const parts = services.map((service) => {
    const hours = Number(service.hours || 0);
    if (service.fixed && (!Number.isFinite(hours) || hours < 0))
      throw new RangeError('Години послуги мають бути невід’ємним числом.');
    const part = service.fixed ? Math.round(hours * rate * 100) : 0;
    if (!Number.isSafeInteger(part)) throw new RangeError('Перевірте години послуги.');
    return { ...service, cents: part };
  });
  const fixed = parts.reduce((sum, part) => sum + part.cents, 0),
    automatic = parts.filter((part) => !part.fixed),
    remaining = cents - fixed;
  if (remaining < 0) throw new RangeError('Години, задані вручну, перевищують загальну кількість.');
  if (!automatic.length && remaining !== 0)
    throw new RangeError('Оберіть «Авто» хоча б для однієї послуги, щоб розподілити залишок годин.');
  if (automatic.length) {
    const base = Math.floor(remaining / automatic.length),
      extra = remaining % automatic.length;
    automatic.forEach((part, index) => (part.cents = base + (index < extra ? 1 : 0)));
  }
  return parts.map(({ cents, ...service }) => ({
    ...service,
    fixed: !!service.fixed,
    hours: cents / 100 / rate,
  }));
}
