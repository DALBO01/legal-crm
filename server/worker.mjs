import { accounts, route } from './http.mjs';
import { selectProvider, sqlRows, workspace } from './store.mjs';

export function createWorker(makeProvider) {
  return {
    async fetch(request, env) {
      try {
        if (!env.DB || !env.ASSETS) throw Error();
        const authenticate = accounts(env.CRM_ACCESS);
        const provider = selectProvider(
          env,
          env.CRM_STORAGE === 'custom' ? await makeProvider?.(env) : undefined,
        );
        const store = workspace(sqlRows(env.DB), provider);
        return await route(request, { store, authenticate, asset: (r) => env.ASSETS.fetch(r) });
      } catch {
        return Response.json(
          { error: 'Перевірте параметри Worker, модуль і прив’язки DB та ASSETS.' },
          { status: 503, headers: { 'Cache-Control': 'no-store' } },
        );
      }
    },
  };
}
export default createWorker();
