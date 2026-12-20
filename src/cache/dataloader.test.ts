// oxlint-disable vitest/require-mock-type-parameters

import { describe, expect, expectTypeOf, it, vi } from "vitest"

import { BatchError } from "../index.ts"

import { createDataLoader } from "./dataloader.ts"

describe("DataLoader", () => {
	describe(".load()", () => {
		it("returns a single value from the batch loader", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			const result = await dataloader.load(5)
			expectTypeOf(result).toBeNumber()
			expect(result).toBe(10)
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([5])
		})

		it("batches multiple loads in the same microtask", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			const promises = [1, 2, 3].map((k) => dataloader.load(k))
			const results = await Promise.all(promises)

			expect(results).toEqual([2, 4, 6])
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1, 2, 3])
		})

		it("caches results and does not call loader twice for the same key", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			await dataloader.load(1)
			await dataloader.load(1)

			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1])
		})

		it("returns cached value synchronously on second call", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			const first = await dataloader.load(7)
			expect(first).toBe(14)

			const second = await dataloader.load(7)
			expect(second).toBe(14)
			expect(loader).toHaveBeenCalledOnce()
		})

		it("rejects when the loader returns an Error for a key", async () => {
			const loader = vi.fn(async (_keys: number[]) => [new Error("not found")])
			const dataloader = createDataLoader<number, number>({ loader })

			await expect(dataloader.load(1)).rejects.toThrow("not found")
		})

		it("caches errors when cacheErrors is not `false`", async () => {
			const error = new Error("not found")
			const loader = vi.fn(async (_keys: number[]) => [error])
			const dataloader = createDataLoader<number, number>({ loader })

			await expect(dataloader.load(1)).rejects.toBe(error)
			await expect(dataloader.load(1)).rejects.toBe(error)

			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1])
		})

		it("does not cache errors when cacheErrors is `false`", async () => {
			const loader = vi.fn(async (_keys: number[]) => [new Error("not found")])
			const dataloader = createDataLoader<number, number>({
				loader,
				cacheErrors: false,
			})

			await expect(dataloader.load(1)).rejects.toThrow("not found")

			expect(loader).toHaveBeenCalledTimes(1)
			expect(loader).toHaveBeenNthCalledWith(1, [1])

			await expect(dataloader.load(1)).rejects.toThrow("not found")
			expect(loader).toHaveBeenCalledTimes(2)
			expect(loader).toHaveBeenNthCalledWith(2, [1])
		})

		it("preserves order of results even with mixed errors and values", async () => {
			const loader = vi.fn(async (keys: number[]) =>
				keys.map((k) => (k === 2 ? new Error("bad key") : k * 10)),
			)
			const dataloader = createDataLoader<number, number>({ loader })

			const promises = [1, 2, 3].map((k) => dataloader.load(k).catch((e) => e))
			const results = await Promise.all(promises)

			expect(results[0]).toBe(10)
			expect(results[1]).toBeInstanceOf(Error)
			expect((results[1] as Error).message).toBe("bad key")
			expect(results[2]).toBe(30)
		})

		it("rejects when the loader throws", async () => {
			const loader = vi.fn(async (_keys: number[]): Promise<number[]> => {
				throw new Error("testing loader throwing")
			})
			const dataloader = createDataLoader<number, number>({ loader })

			await expect(dataloader.load(1)).rejects.toThrow(BatchError)
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1])
		})

		it("does not cache a failed loader batch", async () => {
			const loader = vi
				.fn<(keys: number[]) => Promise<number[]>>()
				.mockRejectedValueOnce(new Error("temporary failure"))
				.mockImplementation(async (keys) => keys.map((key) => key * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			await expect(dataloader.load(1)).rejects.toThrow(BatchError)
			expect(await dataloader.load(1)).toBe(2)
			expect(loader).toHaveBeenCalledTimes(2)
		})
	})

	describe(".loadMany()", () => {
		it("returns an array of values for multiple keys", async () => {
			const loader = vi.fn(async (keys: string[]) => keys.map((k) => k.toUpperCase()))
			const dataloader = createDataLoader<string, string>({ loader })

			const results = await dataloader.loadMany(["a", "b", "c"])
			expectTypeOf(results).toBeArray()
			expect(results).toEqual(["A", "B", "C"])
		})

		it("returns Error objects in the array for failed keys", async () => {
			const loader = vi.fn(async (keys: string[]) =>
				keys.map((k) => (k === "bad" ? new Error("nope") : k.toUpperCase())),
			)
			const dataloader = createDataLoader<string, string>({ loader })

			const results = await dataloader.loadMany(["good", "bad", "ok"])
			expect(results).toHaveLength(3)
			expect(results[0]).toBe("GOOD")
			expect(results[1]).toBeInstanceOf(Error)
			expect(results[2]).toBe("OK")
		})

		it("returns a BatchError for each key when the loader throws", async () => {
			const loader = vi.fn(async (_keys: number[]): Promise<number[]> => {
				throw new Error("testing loader throwing")
			})
			const dataloader = createDataLoader<number, number>({ loader })

			const results = await dataloader.loadMany([1, 2])

			expect(results).toHaveLength(2)
			expect(results[0]).toBeInstanceOf(BatchError)
			expect(results[1]).toBeInstanceOf(BatchError)
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1, 2])
		})
	})

	describe("batching", () => {
		it.each([0, -5, 1.5, Number.NaN])("throws when maxBatchSize is %s", (maxBatchSize) => {
			expect(() =>
				createDataLoader<number, number>({ loader: async (keys) => keys, maxBatchSize }),
			).toThrow(RangeError)
		})

		it("does not split batches when maxBatchSize is Infinity", async () => {
			const loader = vi.fn(async (keys: number[]) => keys)
			const dataloader = createDataLoader({ loader, maxBatchSize: Infinity })

			expect(await dataloader.loadMany([1, 2])).toEqual([1, 2])
			expect(loader).toHaveBeenCalledOnce()
		})

		it("starts all batches in the same microtask", async () => {
			const loader = vi.fn(async (keys: number[]) => keys)
			const dataloader = createDataLoader({ loader, maxBatchSize: 1 })

			const results = dataloader.loadMany([1, 2])
			await Promise.resolve()
			expect(loader).toHaveBeenCalledTimes(2)
			expect(await results).toEqual([1, 2])
		})

		it("respects maxBatchSize and processes remaining queue in a second batch", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({
				loader,
				maxBatchSize: 3,
			})

			const promises = [1, 2, 3, 4, 5].map((k) => dataloader.load(k))
			const results = await Promise.all(promises)

			expect(results).toEqual([2, 4, 6, 8, 10])
			expect(loader).toHaveBeenCalledTimes(2)
			expect(loader).toHaveBeenNthCalledWith(1, [1, 2, 3])
			expect(loader).toHaveBeenNthCalledWith(2, [4, 5])
		})

		it("processes items added mid-batch in a subsequent batch", async () => {
			let firstBatchKeys: number[] = []
			const loader = vi.fn(async (keys: number[]) => {
				if (firstBatchKeys.length === 0) {
					firstBatchKeys = [...keys]
				}
				return keys.map((k) => k * 2)
			})
			const dataloader = createDataLoader<number, number>({ loader })

			const p1 = dataloader.load(1)
			const p2 = dataloader.load(2)
			// After first batch starts, load more
			void p1.then((v) => dataloader.load(v + 100))

			expect(await p1).toBe(2)
			expect(await p2).toBe(4)
			// Wait for mid-batch load to resolve
			await vi.waitFor(async () => {
				expect(loader).toHaveBeenCalledTimes(2)
			})

			expect(firstBatchKeys).toEqual([1, 2])
		})

		it("creates a new microtask for items added mid-batch", async () => {
			const batchCalls: number[][] = []
			const ref = {} as {
				dataloader: ReturnType<typeof createDataLoader<number, number>>
			}
			let midBatchPromise: Promise<number> | undefined
			const loader = vi.fn(async (keys: number[]) => {
				batchCalls.push([...keys])
				// Simulate a load triggered mid-batch during loader execution
				if (batchCalls.length === 1) {
					midBatchPromise = ref.dataloader.load(100)
				}
				return keys.map((k) => k * 2)
			})
			ref.dataloader = createDataLoader<number, number>({ loader })

			const results = await Promise.all([ref.dataloader.load(1), ref.dataloader.load(2)])
			expect(results).toEqual([2, 4])

			// The mid-batch load(100) triggers a second batch via a new microtask
			await vi.waitFor(() => {
				expect(loader).toHaveBeenCalledTimes(2)
			})
			expect(batchCalls[0]).toEqual([1, 2])
			expect(batchCalls[1]).toEqual([100])
			expect(await midBatchPromise).toBe(200)
		})
	})

	describe("caching", () => {
		it("passes duplicate keys to the loader when caching is disabled", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((_, i) => i))
			const dataloader = createDataLoader({ loader, cache: false })

			expect(await dataloader.loadMany([1, 1])).toEqual([0, 1])
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1, 1])
		})

		it("does not call cacheKeyFn when caching is disabled", async () => {
			const cacheKeyFn = vi.fn((key: number) => key)
			const dataloader = createDataLoader<number, number>({
				loader: async (keys) => keys,
				cache: false,
				cacheKeyFn,
			})

			dataloader.prime(1, 99)
			expect(await dataloader.load(1)).toBe(1)
			dataloader.clear(1)
			expect(cacheKeyFn).not.toHaveBeenCalled()
		})

		it("does not remove a primed value when an earlier batch fails", async () => {
			const batch = Promise.withResolvers<number[]>()
			const dataloader = createDataLoader<number, number>({ loader: () => batch.promise })

			const first = dataloader.load(1)
			await Promise.resolve()
			dataloader.clear(1)
			dataloader.prime(1, 42)
			batch.reject(new Error("failed"))

			await expect(first).rejects.toThrow(BatchError)
			expect(await dataloader.load(1)).toBe(42)
		})

		it("does not remove a newer load when cacheErrors is false", async () => {
			const error = new Error("not found")
			const dataloader = createDataLoader<number, number>({
				loader: async (keys) => keys.map((key, i) => (i === 0 ? error : key)),
				cacheErrors: false,
			})

			const first = dataloader.load(1)
			dataloader.clear(1)
			const second = dataloader.load(1)

			await expect(first).rejects.toBe(error)
			expect(await second).toBe(1)
			expect(dataloader.load(1)).toBe(second)
		})

		it("removes the original cache key if the loader modifies the key", async () => {
			const cache = new Map<number, number | Promise<number>>()
			const dataloader = createDataLoader<{ id: number }, number, number>({
				cache,
				cacheKeyFn: (key) => key.id,
				loader: async (keys) => {
					keys[0]!.id = 2
					return []
				},
			})

			await expect(dataloader.load({ id: 1 })).rejects.toThrow(TypeError)
			expect(cache.size).toBe(0)
		})

		it("disables caching when cache is false", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({
				loader,
				cache: false,
			})

			await dataloader.load(1)
			await dataloader.load(1)

			expect(loader).toHaveBeenCalledTimes(2)
		})

		it("uses a custom cache Map when provided", async () => {
			const customCache = new Map<number, number | Error>()
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({
				loader,
				cache: customCache,
			})

			await dataloader.load(1)
			expect(customCache.size).toBe(1)
			expect(customCache.has(1)).toBe(true)

			// Second load should use cache, not call loader again
			await dataloader.load(1)
			expect(loader).toHaveBeenCalledOnce()
		})

		it("uses a custom cacheKeyFn for cache keys", async () => {
			const cacheKeyFn = vi.fn((k: number) => k % 10)
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({
				loader,
				cacheKeyFn,
			})

			await dataloader.load(42)
			expect(cacheKeyFn).toHaveBeenCalledWith(42)
			expect(cacheKeyFn).toHaveReturnedWith(2)
		})

		it("shares a single promise for concurrent loads of the same key", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			const first = dataloader.load(1)
			const second = dataloader.load(1)

			expect(second).toBe(first)
			expect(await first).toBe(2)
			expect(loader).toHaveBeenCalledOnce()
			expect(loader).toHaveBeenCalledWith([1])
		})

		it("shares cached results between structurally equal objects", async () => {
			const loader = vi.fn(async (keys: { id: number }[]) => keys.map(({ id }) => id * 2))
			const dataloader = createDataLoader<{ id: number }, number>({ loader })

			expect(await dataloader.load({ id: 1 })).toBe(2)
			expect(await dataloader.load({ id: 1 })).toBe(2)
			expect(loader).toHaveBeenCalledOnce()
		})

		it("deduplicates equal arrays without mixing up different string values", async () => {
			const loader = vi.fn(async (keys: string[][]) => keys.map((key) => key.join("/")))
			const dataloader = createDataLoader<string[], string>({ loader })

			const results = await dataloader.loadMany([
				["red", "sky"],
				["reds", "ky"],
				["red", "sky"],
			])

			expect(results).toEqual(["red/sky", "reds/ky", "red/sky"])
			expect(loader).toHaveBeenCalledWith([
				["red", "sky"],
				["reds", "ky"],
			])
		})

		it("keeps strings separate from serialized keys in a custom cache", async () => {
			const cache = new Map<string | string[], string>([["key", "cached"]])
			const dataloader = createDataLoader<string | string[], string>({
				cache,
				loader: async (keys) => keys.map(() => "loaded"),
			})

			expect(await dataloader.load("key")).toBe("cached")
			dataloader.prime(["red", "sky"], "primed")
			const serialized = [...cache.keys()][1]!
			expect(await dataloader.load(serialized)).toBe("loaded")
			expect(await dataloader.load(["red", "sky"])).toBe("primed")
		})
	})

	describe(".prime()", () => {
		it("stores a value in the cache without calling the loader", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			dataloader.prime(5, 99)
			const result = await dataloader.load(5)

			expect(result).toBe(99)
			expect(loader).not.toHaveBeenCalled()
		})

		it("does not overwrite an existing cached value", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			dataloader.prime(5, 99)
			dataloader.prime(5, 123)
			const result = await dataloader.load(5)

			expect(result).toBe(99)
		})

		it("does nothing when caching is disabled", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({
				loader,
				cache: false,
			})

			dataloader.prime(5, 99)
			const result = await dataloader.load(5)

			expect(result).toBe(10)
			expect(loader).toHaveBeenCalledOnce()
		})
	})

	describe(".clear()", () => {
		it("removes a single key from the cache", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			await dataloader.load(1)
			expect(loader).toHaveBeenCalledOnce()

			dataloader.clear(1)
			await dataloader.load(1)
			expect(loader).toHaveBeenCalledTimes(2)
		})

		it("does not remove other cached keys", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			await Promise.all([dataloader.load(1), dataloader.load(2)])
			dataloader.clear(1)

			await dataloader.load(2)
			expect(loader).toHaveBeenCalledOnce()
		})
	})

	describe(".clearAll()", () => {
		it("clears keys queued for the next batch", async () => {
			const loader = vi.fn(async (keys: number[]) => keys)
			const dataloader = createDataLoader({ loader })

			const first = dataloader.load(1)
			dataloader.clearAll()
			const second = dataloader.load(1)

			await Promise.all([first, second])
			expect(loader).toHaveBeenCalledWith([1, 1])
			expect(dataloader.load(1)).toBe(second)
		})

		it("removes all keys from the cache", async () => {
			const loader = vi.fn(async (keys: number[]) => keys.map((k) => k * 2))
			const dataloader = createDataLoader<number, number>({ loader })

			await Promise.all([dataloader.load(1), dataloader.load(2)])
			dataloader.clearAll()

			await Promise.all([dataloader.load(1), dataloader.load(2)])
			expect(loader).toHaveBeenCalledTimes(2)
		})
	})

	describe("batch errors", () => {
		it("only rejects the failed batch when the loader throws synchronously", async () => {
			const error = new Error("failed")
			const loader = vi.fn((keys: number[]) => {
				if (keys[0] === 1) throw error
				return Promise.resolve(keys)
			})
			const dataloader = createDataLoader({ loader, maxBatchSize: 1 })

			const [first, second] = await dataloader.loadMany([1, 2])
			expect(first).toBeInstanceOf(BatchError)
			expect(first).toHaveProperty("cause", error)
			expect(second).toBe(2)
		})

		it("allows retrying after the loader throws synchronously", async () => {
			let shouldThrow = true
			const dataloader = createDataLoader<number, number>({
				loader: (keys) => {
					if (shouldThrow) throw new Error("failed")
					return Promise.resolve(keys.map((k) => k * 2))
				},
			})

			await expect(dataloader.load(1)).rejects.toThrow(BatchError)

			shouldThrow = false
			expect(await dataloader.load(1)).toBe(2)
		})

		it("rejects with a TypeError when the loader returns fewer results than keys", async () => {
			const loader = vi.fn(async (keys: number[]) => [keys[0]! * 2])
			const dataloader = createDataLoader<number, number>({ loader })

			const first = dataloader.load(1).catch((error) => error)
			const second = dataloader.load(2).catch((error) => error)
			const [firstError, secondError] = await Promise.all([first, second])

			expect(firstError).toBeInstanceOf(TypeError)
			expect(firstError.message).toContain("length 2")
			expect(firstError.message).toContain("length 1")
			expect(secondError).toBe(firstError)
		})

		it("rejects when the loader returns a non-array value", async () => {
			const dataloader = createDataLoader<number, number>({
				// @ts-expect-error: invalid loader response
				loader: async () => null,
			})

			await expect(dataloader.load(1)).rejects.toThrow(TypeError)
		})

		it("rejects when the loader returns too many results", async () => {
			const dataloader = createDataLoader<number, number>({ loader: async () => [1, 2] })
			await expect(dataloader.load(1)).rejects.toThrow(TypeError)
		})

		it("rejects every load if the loader shortens the keys array", async () => {
			const dataloader = createDataLoader<number, number>({
				loader: async (keys) => {
					keys.pop()
					return keys
				},
			})

			const [first, second] = await dataloader.loadMany([1, 2])
			expect(first).toBeInstanceOf(TypeError)
			expect(second).toBe(first)
		})

		it("allows retrying after a malformed batch response", async () => {
			let malformed = true
			const loader = vi.fn(async (keys: number[]) => (malformed ? [] : keys.map((k) => k * 2)))
			const dataloader = createDataLoader<number, number>({ loader })

			await expect(dataloader.load(1)).rejects.toThrow(TypeError)

			malformed = false
			expect(await dataloader.load(1)).toBe(2)
			expect(loader).toHaveBeenCalledTimes(2)
		})
	})
})
