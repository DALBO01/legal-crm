// This key is only a duplicate warning: keep the original name and never merge
// records on it. Legal forms are stripped only as separate words at an edge.
const LEGAL_FORM =
  '(?:товариство з (?:обмеженою|додатковою) відповідальністю|(?:приватне|публічне) акціонерне товариство|акціонерне товариство|приватне підприємство|фермерське господарство|фізична особа підприємець|т о в|т д в|п р а т|п а т|ф о п|п п|ф г|а т|тов|тдв|пр ат|прат|пат|ат|пп|фг|фоп)';
const PREFIX = new RegExp('^' + LEGAL_FORM + '(?: +|$)', 'u');
const SUFFIX = new RegExp('(?:^| +)' + LEGAL_FORM + '$', 'u');
export function clientNameKey(value) {
  const words = String(value ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('uk')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const name = words.replace(PREFIX, '').replace(SUFFIX, '').trim();
  // A bare legal form is not a useful company identity.
  return name.replace(/ +/gu, '');
}
export function sameClientName(left, right) {
  const key = clientNameKey(left);
  return !!key && key === clientNameKey(right);
}
