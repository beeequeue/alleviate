import { BatchError } from "../error.ts"
import { serializeUnknown } from "../util.ts"

export interface DataLoader<Key, Value> {
	load(key: Key): Promise<Value>
	loadMany(keys: ArrayLike<Key>): Promise<Array<Value | Error>>
	/** Cache a value if the key isn't already cached. Call `clear` first to replace it. */
	prime(key: Key, value: Value | PromiseLike<Value>): void
	clear(key: Key): void
	clearAll(): void
}

export interface DataLoaderOptions<Key, Value, CacheKey = Key> {
	/** Return one value or `Error` per key, in the same order as the keys. */
	loader: (keys: Key[]) => Promise<Array<Value | Error>>
	/**
	 * Pass a custom `Map` or set to `false` to disable caching and deduplication. Defaults to `true`
	 */
	cache?: boolean | Map<CacheKey, Value | PromiseLike<Value> | Error>
	/**
	 * Customize cache key serialization.
	 * Defaults to structural identity for objects and direct identity for primitives.
	 */
	cacheKeyFn?: (key: Key) => CacheKey
	/** Whether to cache errors *returned* from the loader (not the loader fn throwing). Defaults to `true` */
	cacheErrors?: boolean
	/** Max number of keys per batch. Must be a positive integer or `Infinity`. Defaults to `Infinity` */
	maxBatchSize?: number
}

type Callback<Value> = {
	resolve: (value: Value) => void
	reject: (reason?: Error) => void
	clearCache?: () => void
}

export function createDataLoader<Key, Value, CacheKey = Key>(
	options: DataLoaderOptions<Key, Value, CacheKey>,
): DataLoader<Key, Value> {
	const { loader, cache = true, cacheKeyFn, cacheErrors = true, maxBatchSize = Infinity } = options
	if (maxBatchSize !== Infinity && (!Number.isInteger(maxBatchSize) || maxBatchSize < 1)) {
		throw new RangeError("maxBatchSize must be a positive integer or Infinity")
	}

	const cacheMap: Map<CacheKey, Value | PromiseLike<Value> | Error> | null =
		cache === false ? null : cache === true ? new Map() : cache

	let queuedKeys: Key[] = []
	let queuedCallbacks: Callback<Value>[] = []

	const getCacheKey = (key: Key): CacheKey =>
		cacheKeyFn == null ? (serializeUnknown(key) as CacheKey) : cacheKeyFn(key)

	function enqueue(key: Key, clearCache?: () => void): Promise<Value> {
		queuedKeys.push(key)
		if (queuedKeys.length === 1) queueMicrotask(executeBatch)

		return new Promise<Value>((resolve, reject) => {
			queuedCallbacks.push({ resolve, reject, clearCache })
		})
	}

	const load: DataLoader<Key, Value>["load"] = (key) => {
		if (cacheMap == null) return enqueue(key)

		const cacheKey = getCacheKey(key)
		if (cacheMap.has(cacheKey)) {
			const cached = cacheMap.get(cacheKey)!
			return cached instanceof Error ? Promise.reject(cached) : Promise.resolve(cached)
		}

		const promise = enqueue(key, () => {
			// The key may have been cleared and loaded again while the batch was running.
			if (cacheMap.get(cacheKey) === promise) cacheMap.delete(cacheKey)
		})
		cacheMap.set(cacheKey, promise)

		return promise
	}

	const loadMany: DataLoader<Key, Value>["loadMany"] = async (keys) =>
		Promise.all(
			Array.from(keys, (key) =>
				load(key).catch((error: unknown) =>
					error instanceof Error ? error : new Error(String(error)),
				),
			),
		)

	function rejectBatch(callbacks: Callback<Value>[], error: Error) {
		for (const callback of callbacks) {
			callback.clearCache?.()
			callback.reject(error)
		}
	}

	async function dispatch(keys: Key[], callbacks: Callback<Value>[]) {
		let results: Array<Value | Error>
		try {
			results = await loader(keys)
		} catch (error) {
			rejectBatch(callbacks, new BatchError(error))
			return
		}

		if (!Array.isArray(results) || results.length !== callbacks.length) {
			const received = Array.isArray(results)
				? `an array of length ${results.length}`
				: typeof results
			const error = new TypeError(
				`Expected the loader to return an array of length ${callbacks.length}, received ${received}`,
			)
			rejectBatch(callbacks, error)
			return
		}

		for (let i = 0; i < callbacks.length; i++) {
			const callback = callbacks[i]!
			const result = results[i]!
			if (result instanceof Error) {
				if (!cacheErrors) callback.clearCache?.()
				callback.reject(result)
			} else {
				callback.resolve(result)
			}
		}
	}

	function executeBatch() {
		const keys = queuedKeys
		const callbacks = queuedCallbacks
		queuedKeys = []
		queuedCallbacks = []

		if (keys.length <= maxBatchSize) {
			void dispatch(keys, callbacks)
		} else {
			for (let start = 0; start < keys.length; start += maxBatchSize) {
				void dispatch(
					keys.slice(start, start + maxBatchSize),
					callbacks.slice(start, start + maxBatchSize),
				)
			}
		}
	}

	return {
		load,
		loadMany,
		prime(key: Key, value: Value | PromiseLike<Value>) {
			if (cacheMap == null) return

			const cacheKey = getCacheKey(key)
			if (!cacheMap.has(cacheKey)) cacheMap.set(cacheKey, value)
		},
		clear(key: Key) {
			cacheMap?.delete(getCacheKey(key))
		},
		clearAll() {
			cacheMap?.clear()
		},
	}
}
