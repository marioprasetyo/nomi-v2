import { apiUrl } from './api';

type CacheEntry<T> = {
	value: T;
	expiresAt: number;
	staleUntil: number;
};

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

const isTestEnv = () => typeof process !== 'undefined' && Boolean(process.env?.VITEST);

export function withTimeout(init: RequestInit | undefined, timeoutMs: number): RequestInit {
	if (init?.signal || timeoutMs <= 0 || typeof AbortSignal?.timeout !== 'function') return init ?? {};
	return { ...init, signal: AbortSignal.timeout(timeoutMs) };
}

export function clearPublicCache(): void {
	cache.clear();
	inflight.clear();
}

export type PublicCacheOptions<T> = {
	key: string;
	ttlMs: number;
	staleMs?: number;
	fallbackTtlMs?: number;
	fallback: T;
	forceCache?: boolean;
};

/**
 * In-isolate TTL + stale-while-revalidate cache for public, non-user-specific API reads.
 * Keeps public/auth pages instant on warm Workers without blocking UI render on remote API latency.
 */
export async function cachedPublic<T>(options: PublicCacheOptions<T>, loader: () => Promise<{ ok: true; value: T } | { ok: false }>): Promise<T> {
	const useCache = options.forceCache === true || !isTestEnv();
	const cacheKey = `${apiUrl('')}:${options.key}`;
	const now = Date.now();

	if (useCache) {
		const hit = cache.get(cacheKey) as CacheEntry<T> | undefined;
		if (hit && now < hit.expiresAt) return hit.value;
		if (hit && now < hit.staleUntil) {
			if (!inflight.has(cacheKey)) {
				void refreshEntry(cacheKey, options, loader).catch(() => {});
			}
			return hit.value;
		}
		const pending = inflight.get(cacheKey) as Promise<T> | undefined;
		if (pending) return pending;
	}

	const run = refreshEntry(cacheKey, options, loader, useCache);
	return run;
}

async function refreshEntry<T>(
	cacheKey: string,
	options: PublicCacheOptions<T>,
	loader: () => Promise<{ ok: true; value: T } | { ok: false }>,
	useCache = true,
): Promise<T> {
	const promise = (async () => {
		try {
			const result = await loader();
			const now = Date.now();
			if (result.ok) {
				if (useCache) {
					const staleMs = options.staleMs ?? options.ttlMs * 10;
					cache.set(cacheKey, { value: result.value, expiresAt: now + options.ttlMs, staleUntil: now + options.ttlMs + staleMs });
				}
				return result.value;
			}
			if (useCache && (options.fallbackTtlMs ?? 5_000) > 0) {
				const ttl = options.fallbackTtlMs ?? 5_000;
				cache.set(cacheKey, { value: options.fallback, expiresAt: now + ttl, staleUntil: now + ttl });
			}
			return options.fallback;
		} catch {
			if (useCache && (options.fallbackTtlMs ?? 5_000) > 0) {
				const now = Date.now();
				const ttl = options.fallbackTtlMs ?? 5_000;
				cache.set(cacheKey, { value: options.fallback, expiresAt: now + ttl, staleUntil: now + ttl });
			}
			return options.fallback;
		} finally {
			inflight.delete(cacheKey);
		}
	})();

	if (useCache) inflight.set(cacheKey, promise);
	return promise;
}
