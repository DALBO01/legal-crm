// Same normalisation for CRM duplicate detection and the DSA schedule.
export const courtNumberKey = (value) =>
  String(value ?? '')
    .trim()
    .replace(/[№#]/gu, '')
    .normalize('NFKC')
    .toLocaleLowerCase('uk')
    .replace(/^справа\s*/u, '')
    .replace(/[№#\s]/gu, '')
    .replace(/[／⁄∕]/gu, '/')
    .replace(/[–—−]/gu, '-');

export function courtKey(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\p{Cf}'’ʼ\x60]/gu, '')
    .replace(/(^|[^\p{L}])(?:міста|місто|м\.?)(?=\s|[^\p{L}]|$)/gu, '$1')
    .replace(/(^|\s)м\./gu, '$1')
    .replace(/(^|\s)обл\.?(?=\s|$)/gu, '$1області')
    .replace(/(^|\s)р[–-]ний(?=\s|$)/gu, '$1районний')
    .replace(/[^\p{L}\p{N}]/gu, '');
}
export const inLviv = (court) =>
  /(?:львів|львов|^восьмий апеляційний адміністративний суд$|^західний апеляційний господарський суд$)/iu.test(
    court,
  );

// A bucket is intentionally shared by many unrelated public entries. No
// exact number, court, private identifier or client information is requested.
export function publicBucket(number) {
  let h = 2166136261;
  for (let i = 0; i < number.length; i++) h = Math.imul(h ^ number.charCodeAt(i), 16777619);
  return (h ^ (h >>> 16)) & 16383;
}
