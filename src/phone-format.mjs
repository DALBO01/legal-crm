// Display only. Stored phone fields remain untouched until the user saves a record.
// This dependency-free ESM module is also loaded synchronously by the desktop runtime.
const phoneCharacters = /^\+?[\d\s().-]+$/u;
const ukrainianCandidate = /(?<![\d+])(?:00380|\+?380|0)(?:[\s().-]*\d){9}(?!\d)/gu;

function ukrainianDigits(value) {
  const text = String(value ?? '').trim();
  if (!phoneCharacters.test(text)) return null;
  const compact = text.replace(/[\s().-]/gu, '');
  if (compact.startsWith('+') && !compact.startsWith('+380')) return null;
  const digits = compact.replace(/^\+/u, '');
  if (/^0\d{9}$/u.test(digits)) return '38' + digits;
  if (/^380\d{9}$/u.test(digits)) return digits;
  if (/^00380\d{9}$/u.test(digits)) return digits.slice(2);
  return null;
}

export function formatPhoneNumber(value) {
  const text = String(value ?? '').trim(),
    digits = ukrainianDigits(text);
  return digits
    ? `+380 ${digits.slice(3, 5)} ${digits.slice(5, 8)} ${digits.slice(8, 10)} ${digits.slice(10, 12)}`
    : text;
}

function valuesInPart(part) {
  if (ukrainianDigits(part)) return [formatPhoneNumber(part)];
  // A foreign international number may contain a zero after its country code.
  // It must never be interpreted as a Ukrainian domestic number within the same string.
  const compact = part.replace(/[\s().-]/gu, '');
  if (phoneCharacters.test(part) && /^(?:\+|00)/u.test(compact) && !/^(?:\+380|00380)/u.test(compact))
    return [part];
  if ((part.match(/\+/gu) || []).length > 1) {
    const pieces = part
      .split(/(?=\+)/u)
      .map((x) => x.trim())
      .filter(Boolean);
    if (pieces.every((piece) => phoneCharacters.test(piece))) return pieces.flatMap(valuesInPart);
  }
  const matches = [...part.matchAll(ukrainianCandidate)];
  if (matches.length) {
    const rest = part.replace(ukrainianCandidate, '');
    if (/^[\s/|.-]*$/u.test(rest)) return matches.map((match) => formatPhoneNumber(match[0]));
    if (/\d/u.test(rest) && !/(?:доб|внутр|ext)\.?/iu.test(rest)) return [part];
    // Preserve extension numbers and descriptive suffixes rather than silently dropping them.
    if (!/\+\s*(?!380)\d/u.test(part)) return [part.replace(ukrainianCandidate, formatPhoneNumber)];
  }
  return [part];
}

export function phoneValues(value) {
  if (typeof value !== 'string') return [];
  return [
    ...new Set(
      value
        .split(/[;,\r\n]+/u)
        .map((x) => x.trim())
        .filter(Boolean)
        .flatMap(valuesInPart),
    ),
  ];
}

export function formatPhoneList(value) {
  return phoneValues(value).join(', ');
}

// A pasted +380 display value must still find an older contact stored as 0XXXXXXXXX.
export function phoneSearchMatches(value, query) {
  const text = String(query ?? '').trim();
  if (!phoneCharacters.test(text)) return false;
  let digits = text.replace(/\D/gu, '');
  if (digits.length < 3) return false;
  if (digits.startsWith('00380')) digits = digits.slice(2);
  else if (digits.startsWith('0') && !digits.startsWith('00')) digits = '38' + digits;
  return phoneValues(value).some((phone) => phone.replace(/\D/gu, '').includes(digits));
}
