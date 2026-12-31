// Only structured names and procedural roles from an advocate's DSA match.
// No free text, contacts, addresses or identifiers are part of a suggestion.
const sides = new Map(
  Object.entries({
    позивача: 'позивач',
    відповідача: 'відповідач',
    заявника: 'заявник',
    боржника: 'боржник',
    стягувача: 'стягувач',
    потерпілого: 'потерпілий',
    потерпілої: 'потерпіла',
    підозрюваного: 'підозрюваний',
    обвинуваченого: 'обвинувачений',
    'третьої особи': 'третя особа',
    'заінтересованої особи': 'заінтересована особа',
    'цивільного позивача': 'цивільний позивач',
    'цивільного відповідача': 'цивільний відповідач',
    скаржника: 'скаржник',
    апелянта: 'апелянт',
    кредитора: 'кредитор',
    'заявника апеляційної інстанції': 'заявник апеляційної інстанції',
    'заявника касаційної інстанції': 'заявник касаційної інстанції',
    'позивача (заявника)': 'позивач (заявник)',
    'відповідача (боржника)': 'відповідач (боржник)',
  }),
);
const clients = new Set([
  ...sides.values(),
  'правопорушник',
  'особа, яка притягається до адміністративної відповідальності',
  'засуджений',
  'виправданий',
  'підсудний',
  'відповідач (боржник)',
  'позивач (заявник)',
  'відповідач (заінтересована особа)',
  'третя особа без самостійних вимог',
  'третя особа із самостійними вимогами',
  'зацікавлена особа',
  'стягувач (заінтересована особа)',
  'позивач в особі',
  'за участю',
  'особа, що подала скаргу',
  'інша особа',
  'інший учасник справи',
  'інший учасник процесу',
]);
const counsel = new Set([
  'представник',
  'захисник',
  'адвокат',
  'законний представник',
  ...Array.from(sides.keys()).flatMap((x) => [
    'представник ' + x,
    'захисник ' + x,
    'адвокат ' + x,
    'законний представник ' + x,
  ]),
]);
const roles = new Set([
  ...clients,
  ...counsel,
  'свідок',
  'понятий',
  'прокурор',
  'секретар судового засідання',
  'перекладач',
  'експерт',
  'спеціаліст',
  'арбітражний керуючий',
  'державний виконавець',
  'приватний виконавець',
]);
const clean = (x) =>
  typeof x === 'string'
    ? x
        .normalize('NFKC')
        .replace(/[\p{Cc}\p{Cf}]/gu, ' ')
        .replace(/\s+/gu, ' ')
        .trim()
    : '';
const roleOf = (x) => clean(x).toLocaleLowerCase('uk');
const validName = (x) =>
  x.length <= 170 &&
  /\p{L}{2}/u.test(x) &&
  !/[<>@{}[\]\\:;|=*#_]|(?:\d[\s().-]*){5}|(?:www\.|https?|\.ua\b|\.com\b)|(?:^|\s)(?:рнокпп|єдрпоу|іпн|тел\.?|телефон|адреса|вул\.?|просп\.?|кв\.?|паспорт|email|e-mail|особа\s*\d+|невідом(?:а|ий|і)|приховано|знеособлено)(?!\p{L})/iu.test(
    x,
  );
export const canBeClient = (role) => clients.has(roleOf(role));
export function courtParties(value) {
  if (!Array.isArray(value?.list)) return;
  const list = [],
    seen = new Set();
  let partial = !!value.partial || value.list.length > 32;
  for (const item of value.list.slice(0, 32)) {
    const role = roleOf(item?.role),
      name = clean(item?.name);
    if (!roles.has(role) || !validName(name)) {
      partial = true;
      continue;
    }
    const key = role + '|' + name.toLocaleLowerCase('uk');
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ role, name });
  }
  const via = roleOf(value.via);
  if (list.length)
    return { list, ...(counsel.has(via) ? { via } : {}), ...(partial ? { partial: true } : {}) };
}
// A process role alone is a hint, never proof of representation. An
// incomplete list, generic lawyer or several same-side names need a choice.
export function likelyParty(parties) {
  if (!parties?.via || parties.partial) return;
  const side = sides.get(parties.via.replace(/^(?:(?:законний )?представник|адвокат|захисник) /u, ''));
  if (!side) return;
  const matches = parties.list.filter(
    (p) =>
      canBeClient(p.role) &&
      (p.role === side || p.role.startsWith(side + ' (') || p.role.endsWith('(' + side + ')')),
  );
  if (matches.length === 1) return matches[0];
}
