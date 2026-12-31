import { courtNumberKey, courtKey } from './court-match.mjs';

// A court case number, a court's own proceeding number and an ERDR number
// are different identifiers. Only the first is sent through the public index.
export const COURT_STAGES = [
  'Досудове розслідування',
  'Підготовче провадження',
  'Перша інстанція',
  'Судовий розгляд',
  'Апеляція',
  'Касація',
  'Виконання',
  'Інше',
];
export const COURT_FIELDS = [
  'courtNumber',
  'court',
  'judge',
  'courtPanel',
  'courtProceeding',
  'courtStage',
];
const limits = {
  courtNumber: 100,
  court: 260,
  judge: 520,
  courtPanel: 1100,
  courtProceeding: 100,
  courtStage: 50,
};
export function courtLinks(m = {}) {
  return [m, ...(Array.isArray(m.courtLinks) ? m.courtLinks : [])];
}
export function allCourtNumbers(m) {
  return [
    ...new Set(
      courtLinks(m)
        .map((x) => courtNumberKey(x.courtNumber))
        .filter(Boolean),
    ),
  ];
}
export function trackKey(value) {
  const key = courtNumberKey(value);
  return key.length <= 75 && /\d\/\d/u.test(key) && /^[\p{L}0-9/.,_()-]+$/u.test(key) ? key : '';
}
export function matchingLinks(m, n) {
  return courtLinks(m).filter((link) => courtNumberKey(link.courtNumber) === n);
}
const sameText = (a, b) => String(a ?? '').trim() === String(b ?? '').trim();
function valid(value, name) {
  return (
    value === undefined ||
    (typeof value === 'string' && value.length <= limits[name] && !/[\p{Cc}\p{Cf}]/u.test(value))
  );
}
// The stage is inferred from the court and proceeding, never from a
// decision signer or an occurrence of "appeal" in a free-text description.
export function dsaStage(court, proceeding = '') {
  const name = String(court || '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('uk');
  const code = courtNumberKey(proceeding);
  if (/^1-кс(?:\/|$)/u.test(code)) return 'Досудове розслідування';
  if (/(?:^|[^\p{L}])апеляційн(?:ий|а)\s/iu.test(name)) return 'Апеляція';
  if (/(?:^|[^\p{L}])касаційний\s|^верховний суд(?:\s|$)/iu.test(name)) {
    if (/^п(?:з)?\//u.test(code)) return 'Перша інстанція';
    if (/^а\//u.test(code)) return 'Апеляція';
    return 'Касація';
  }
  if (
    /(?:^|\s)(?:районний|міськрайонний|міський|районний у місті|окружний адміністративний|господарський|окружний|районний у м\.) суд(?:\s|$)/iu.test(
      name,
    ) ||
    /^(?:вищий антикорупційний|районний|міський|міськрайонний) суд(?:\s|$)/iu.test(name)
  )
    return 'Перша інстанція';
  return '';
}
export function instanceOf(stage) {
  if (['Перша інстанція', 'Судовий розгляд', 'Підготовче провадження'].includes(stage))
    return 'Перша інстанція';
  return ['Касація', 'Апеляція', 'Досудове розслідування'].includes(stage) ? stage : '';
}
export function validateCourtLinks(m) {
  if (
    m.courtDsa !== undefined &&
    (!Array.isArray(m.courtDsa) ||
      m.courtDsa.length > 61 ||
      m.courtDsa.some(
        (x) => typeof x !== 'string' || (x !== '' && !/^\d{4}-\d{2}-\d{2}:(?:J|P|JP)$/u.test(x)),
      ))
  )
    throw Error('Перевірте джерело даних суду.');
  if (m.courtLinks !== undefined && (!Array.isArray(m.courtLinks) || m.courtLinks.length > 60))
    throw Error('Дозволено до 60 додаткових судових номерів на одну справу.');
  const seen = new Set();
  for (const [i, x] of courtLinks(m).entries()) {
    if (
      !x ||
      typeof x !== 'object' ||
      Array.isArray(x) ||
      (i && Object.keys(x).some((k) => !COURT_FIELDS.includes(k)))
    )
      throw Error('Перевірте дані судового провадження.');
    for (const field of COURT_FIELDS) {
      // Keep previously accepted free-form primary fields readable.
      if (!i && ['court', 'judge', 'courtNumber'].includes(field)) continue;
      if (!valid(x[field], field)) throw Error('Перевірте довжину та формат реквізитів суду.');
    }
    if (x.courtStage && !COURT_STAGES.includes(x.courtStage))
      throw Error('Виберіть етап судового розгляду.');
    if (i && !trackKey(x.courtNumber))
      throw Error('Для кожного додаткового провадження вкажіть судовий номер, наприклад 461/123/26.');
    if (!x.courtNumber) continue;
    const key = JSON.stringify([
      courtNumberKey(x.courtNumber),
      courtKey(x.court),
      courtNumberKey(x.courtProceeding),
      x.courtStage || '',
    ]);
    if (seen.has(key)) throw Error('Цей номер із таким судом, етапом і провадженням уже є в картці.');
    seen.add(key);
  }
}
export function hearingCourtNumber(hearing, m) {
  if (hearing.courtNumber) return hearing.courtNumber;
  if (!m) return '';
  const found = courtLinks(m).filter(
    (x) => courtKey(x.court) && courtKey(x.court) === courtKey(hearing.court),
  );
  if (found.length === 1) return found[0].courtNumber || '';
  return m.courtNumber || '';
}
export function sameLink(a, b) {
  return COURT_FIELDS.every((k) => sameText(a[k], b[k]));
}
