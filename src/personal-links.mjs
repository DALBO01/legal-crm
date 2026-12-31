export const LINK_LABEL_LIMIT = 20;
export function linkData(data) {
  if (typeof data?.label !== 'string' || typeof data?.url !== 'string')
    throw new Error('Вкажіть назву та HTTPS-посилання.');
  const label = data.label.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (!label || Array.from(label).length > LINK_LABEL_LIMIT || /[\p{Cc}\p{Cf}]/u.test(label))
    throw new Error('Назва кнопки — від 1 до 20 символів.');
  if (data.url.length > 2048 || /[\p{Cc}\p{Cf}\s]/u.test(data.url.trim()))
    throw new Error('Перевірте посилання.');
  let url;
  try {
    url = new URL(data.url.trim());
  } catch {
    throw new Error('Вкажіть повне HTTPS-посилання.');
  }
  if (url.protocol !== 'https:' || url.username || url.password || !url.hostname)
    throw new Error('Потрібне HTTPS-посилання без логіна й пароля.');
  return { label, url: url.href };
}
export const personalLinks = (state, actor) =>
  structuredClone(Object.hasOwn(state?.personalLinks || {}, actor) ? state.personalLinks[actor] : []);
export function changePersonalLink(state, actor, data, remove = false) {
  const links = personalLinks(state, actor),
    index = links.findIndex((l) => l.id === data?.id);
  if (data?.id && index < 0) throw new Error('Посилання не знайдено у вашому профілі.');
  if (remove) {
    if (index < 0) throw new Error('Оберіть посилання.');
    links.splice(index, 1);
  } else {
    const value = { id: index < 0 ? crypto.randomUUID() : links[index].id, ...linkData(data) };
    if (index < 0) links.push(value);
    else links[index] = value;
  }
  const next = structuredClone(state);
  next.personalLinks ??= {};
  Object.defineProperty(next.personalLinks, actor, {
    value: links,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  return next;
}
