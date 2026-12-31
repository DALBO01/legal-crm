const hundreds = [
  '',
  'сто',
  'двісті',
  'триста',
  'чотириста',
  'п’ятсот',
  'шістсот',
  'сімсот',
  'вісімсот',
  'дев’ятсот',
];
const tens = [
  '',
  '',
  'двадцять',
  'тридцять',
  'сорок',
  'п’ятдесят',
  'шістдесят',
  'сімдесят',
  'вісімдесят',
  'дев’яносто',
];
const teens = [
  'десять',
  'одинадцять',
  'дванадцять',
  'тринадцять',
  'чотирнадцять',
  'п’ятнадцять',
  'шістнадцять',
  'сімнадцять',
  'вісімнадцять',
  'дев’ятнадцять',
];
const units = ['', 'один', 'два', 'три', 'чотири', 'п’ять', 'шість', 'сім', 'вісім', 'дев’ять'];
const scales = [
  null,
  ['тисяча', 'тисячі', 'тисяч', 'female'],
  ['мільйон', 'мільйони', 'мільйонів'],
  ['мільярд', 'мільярди', 'мільярдів'],
  ['трильйон', 'трильйони', 'трильйонів'],
];
const currencies = {
  UAH: {
    major: ['гривня', 'гривні', 'гривень', 'female'],
    minor: ['копійка', 'копійки', 'копійок', 'female'],
  },
  USD: { major: ['долар США', 'долари США', 'доларів США'], minor: ['цент', 'центи', 'центів'] },
  EUR: { major: ['євро', 'євро', 'євро'], minor: ['євроцент', 'євроценти', 'євроцентів'] },
};
function noun(n, forms) {
  const last100 = n % 100,
    last = n % 10;
  return forms[last100 >= 11 && last100 <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2];
}
function triad(n, female) {
  const words = [];
  if (n >= 100) words.push(hundreds[Math.floor(n / 100)]);
  n %= 100;
  if (n >= 10 && n < 20) words.push(teens[n - 10]);
  else {
    if (n >= 20) words.push(tens[Math.floor(n / 10)]);
    const unit = n % 10;
    if (unit) words.push(female && unit <= 2 ? (unit === 1 ? 'одна' : 'дві') : units[unit]);
  }
  return words.join(' ');
}
function integerWords(n, female = false) {
  if (n === 0) return 'нуль';
  const words = [];
  let scale = 0;
  while (n) {
    const part = n % 1000;
    if (part) {
      const forms = scales[scale];
      words.unshift(
        triad(part, scale ? forms[3] === 'female' : female) + (scale ? ' ' + noun(part, forms) : ''),
      );
    }
    n = Math.floor(n / 1000);
    scale++;
  }
  return words.join(' ');
}
/** Spell the same two-decimal amount shown in documents, including the minor currency. */
export function amountInWords(value, currency = 'UAH') {
  const amount = Number(value),
    forms = currencies[currency];
  const [whole, fraction] = amount
    .toLocaleString('en-US', { useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2 })
    .split('.');
  const cents = Number(whole) * 100 + Number(fraction);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isSafeInteger(cents))
    throw new RangeError('Сума виходить за межі точного запису прописом.');
  if (!forms) throw new RangeError('Непідтримувана валюта.');
  const major = Math.floor(cents / 100),
    minor = cents % 100;
  const text = `${integerWords(major, forms.major[3] === 'female')} ${noun(major, forms.major)} ${integerWords(minor, forms.minor[3] === 'female')} ${noun(minor, forms.minor)}`;
  return text[0].toUpperCase() + text.slice(1);
}
