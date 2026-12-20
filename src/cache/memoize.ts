import { serializeArgs } from "./serializer.ts"

type GenericSyncFn = (...args: any) => any

type MemoizeOptions<Fn extends GenericSyncFn> = {
	max?: number
	serialize?: (...args: Parameters<Fn>) => string
	keepNullish?: boolean
}

export function memoize<Fn extends GenericSyncFn>(fn: Fn, options?: MemoizeOptions<Fn>): Fn {
	type Return = ReturnType<Fn>

	const cache = new Map<unknown, Return>()

	return ((...args) => {
		const key =
			options?.serialize != null ? options.serialize(...(args as any)) : serializeArgs(args)

		if (cache.has(key)) return cache.get(key)

		const result = fn(...args)
		if (result == null && !options?.keepNullish) return result

		cache.set(key, result)
		if (options?.max != null && cache.size > options.max) {
			cache.delete(cache.keys().next().value)
		}

		if (result instanceof Promise) {
			function remove() {
				// The promise might have been evicted and replaced while pending.
				if (cache.get(key) === result) cache.delete(key)
			}

			void result.then((value) => {
				if (value == null && !options?.keepNullish) remove()
				return value
			}, remove)
		}

		return result
	}) as Fn
}
