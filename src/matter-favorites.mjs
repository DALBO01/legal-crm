export function favoriteMatterIds(state, actorId, matters) {
  const stored = Object.hasOwn(state.matterFavorites || {}, actorId)
    ? state.matterFavorites[actorId]
    : [];
  const allowed = new Set(matters.map((m) => m.id));
  return Array.isArray(stored)
    ? [...new Set(stored.filter((id) => typeof id === 'string' && allowed.has(id)))]
    : [];
}
export function changeMatterFavorite(state, actorId, matters, { id, favorite } = {}) {
  if (typeof id !== 'string' || typeof favorite !== 'boolean' || !matters.some((m) => m.id === id))
    throw new Error('Оберіть доступну справу.');
  const next = structuredClone(state),
    ids = favoriteMatterIds(state, actorId, matters).filter((value) => value !== id);
  if (favorite) ids.push(id);
  next.matterFavorites ??= {};
  Object.defineProperty(next.matterFavorites, actorId, {
    value: ids,
    enumerable: true,
    writable: true,
    configurable: true,
  });
  return next;
}
export function favoritesFirst(rows, ids, key = (row) => row.id) {
  const favorites = new Set(ids || []);
  return [...rows].sort((a, b) => Number(favorites.has(key(b))) - Number(favorites.has(key(a))));
}
