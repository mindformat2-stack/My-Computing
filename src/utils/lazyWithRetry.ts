import { lazy, type ComponentType } from 'react';

const RELOAD_STORAGE_KEY = 'mycomputing_chunk_reload_at';
const RELOAD_COOLDOWN_MS = 15_000;

export function isDynamicImportError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '');
  return /failed to fetch dynamically imported module|importing a module script failed|error loading dynamically imported module|loading chunk [\w-]+ failed|chunkloaderror/i.test(
    msg
  );
}

export async function importWithRetry<T>(
  loader: () => Promise<T>,
  options: { retries?: number; delayMs?: number; allowReload?: boolean } = {}
): Promise<T> {
  const retries = options.retries ?? 2;
  const delayMs = options.delayMs ?? 350;
  const allowReload = options.allowReload ?? true;

  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await loader();
    } catch (err) {
      lastError = err;
      if (attempt < retries && isDynamicImportError(err)) {
        await new Promise((resolve) => {
          if (typeof window !== 'undefined') {
            window.setTimeout(resolve, delayMs * (attempt + 1));
          } else {
            resolve(undefined);
          }
        });
        continue;
      }
      break;
    }
  }

  // If a build/dev module hash changed while an older tab was open, clear stale
  // shell caches and perform a guarded reload so the browser fetches fresh modules.
  if (allowReload && typeof window !== 'undefined' && isDynamicImportError(lastError)) {
    try {
      const lastReload = Number(window.sessionStorage.getItem(RELOAD_STORAGE_KEY) || '0');
      const now = Date.now();
      if (!Number.isFinite(lastReload) || now - lastReload > RELOAD_COOLDOWN_MS) {
        window.sessionStorage.setItem(RELOAD_STORAGE_KEY, String(now));
        if (typeof window.caches !== 'undefined') {
          void window.caches
            .keys()
            .then((keys) =>
              Promise.all(
                keys
                  .filter((k) => k.startsWith('mycomputing-'))
                  .map((k) => window.caches.delete(k))
              )
            )
            .catch(() => {})
            .finally(() => window.location.reload());
        } else {
          window.location.reload();
        }
        return new Promise<T>(() => {});
      }
    } catch {
      // Fall through to ErrorBoundary if sessionStorage is unavailable
    }
  }

  throw lastError;
}

export function lazyWithRetry<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  return lazy(() => importWithRetry(loader, { allowReload: true }));
}
