// A contact is not identified by a phone alone: courts often share lines.
const text = (value) =>
  String(value || '')
    .normalize('NFKC')
    .toLocaleLowerCase('uk-UA')
    .replace(/[’ʼ`]/gu, "'")
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
export function contactPhoneKeys(value) {
  return [
    ...new Set(
      (String(value || '').match(/(?:\+?380|0)[\d\s().-]{8,22}\d/g) || [])
        .map((v) => {
          const digits = v.replace(/\D/g, '');
          return digits.startsWith('380') && digits.length === 12 ? digits.slice(2) : digits;
        })
        .filter((v) => /^0\d{9}$/.test(v)),
    ),
  ];
}
export function equivalentContact(a, b) {
  const aa = contactPhoneKeys(a.phone),
    bb = contactPhoneKeys(b.phone),
    samePhone = aa.some((phone) => bb.includes(phone)),
    sameEmail =
      !!a.email &&
      String(a.email).trim().toLowerCase() ===
        String(b.email || '')
          .trim()
          .toLowerCase();
  if (!samePhone && !sameEmail) return false;
  const nameA = text(a.name),
    nameB = text(b.name),
    sameName = !!nameA && nameA === nameB,
    sameOrganization = !!text(a.organization) && text(a.organization) === text(b.organization);
  const descriptiveName =
    sameOrganization &&
    Math.min(nameA.length, nameB.length) >= 12 &&
    (nameA.includes(nameB) || nameB.includes(nameA));
  const role = (v) => (/секретар/iu.test(v) ? 'secretary' : /помічни/iu.test(v) ? 'assistant' : '');
  const label = (v) => text([v.name, v.position].filter(Boolean).join(' ')),
    judge = (v) => label(v).match(/судді ([\p{L}']{4,})/u)?.[1];
  const sameCourtRole =
    sameOrganization &&
    !!judge(a) &&
    judge(a) === judge(b) &&
    !!role(label(a)) &&
    role(label(a)) === role(label(b));
  return sameName || descriptiveName || sameCourtRole;
}
export function validatedContactBatch(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > 250)
    throw Error('Імпорт має містити від 1 до 250 контактів.');
  const keys = ['name', 'category', 'position', 'organization', 'phone', 'email', 'address', 'notes'];
  return rows.map((row) => {
    if (
      !row ||
      typeof row !== 'object' ||
      Array.isArray(row) ||
      Object.keys(row).some((k) => ![...keys, 'visibility'].includes(k))
    )
      throw Error('Некоректні поля контакту.');
    const result = {};
    for (const key of keys) {
      const value = row[key] ?? '';
      if (
        typeof value !== 'string' ||
        value.length > (key === 'notes' ? 2000 : 500) ||
        value.includes('\u0000')
      )
        throw Error('Некоректний текст контакту.');
      result[key] = value.trim();
    }
    if (!result.name || (!result.phone && !result.email))
      throw Error('Для контакту потрібні назва та телефон або пошта.');
    if (row.visibility !== undefined && row.visibility !== 'shared')
      throw Error('Цей імпорт додає лише спільні контакти.');
    return { ...result, category: result.category || 'Інше', visibility: 'shared' };
  });
}
