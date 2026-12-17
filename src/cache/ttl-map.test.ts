import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createTTLMap } from "./ttl-map.ts"

describe("createTTLMap", () => {
	beforeEach(() => {
		vi.useFakeTimers()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	describe(".has()", () => {
		it("should return false when key does not exist", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			expect(map.has("key")).toBe(false)
		})

		it("should return true when key exists and has not expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			expect(map.has("key")).toBe(true)
		})

		it("should return false when key has expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(1001)
			expect(map.has("key")).toBe(false)
		})

		it("should return true when key is exactly at expiry boundary", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(1000)
			expect(map.has("key")).toBe(true)
		})

		it("should return true when the value is null", () => {
			const map = createTTLMap<string, string | null>({ ttl: 1000 })
			map.set("key", null)
			expect(map.has("key")).toBe(true)
		})
	})

	describe(".get()", () => {
		it("should return null when key does not exist", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			expect(map.get("key")).toBeNull()
		})

		it("should return value when key exists and has not expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			expect(map.get("key")).toBe("value")
		})

		it("should return null when key has expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(1001)
			expect(map.get("key")).toBeNull()
		})
	})

	describe(".peek()", () => {
		it("should return null when key does not exist", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			expect(map.peek("key")).toBeNull()
		})

		it("should return value when key exists and has not expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			expect(map.peek("key")).toBe("value")
		})

		it("should return null when key has expired", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(1001)
			expect(map.peek("key")).toBeNull()
		})
	})

	describe(".set()", () => {
		it("should store a value with the default ttl", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			expect(map.get("key")).toBe("value")
		})

		it("should allow overriding ttl per entry", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("short", "value", 500)
			map.set("long", "value", 2000)

			vi.advanceTimersByTime(600)
			expect(map.has("short")).toBe(false)
			expect(map.has("long")).toBe(true)
		})

		it("should overwrite an existing key and reset its ttl", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "first")
			vi.advanceTimersByTime(800)
			map.set("key", "second")
			vi.advanceTimersByTime(400)
			expect(map.get("key")).toBe("second")
		})
	})

	describe(".delete()", () => {
		it("should remove an existing key", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			map.delete("key")
			expect(map.has("key")).toBe(false)
			expect(map.get("key")).toBeNull()
		})

		it("should not throw when deleting a non-existent key", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			expect(() => map.delete("missing")).not.toThrow()
		})
	})

	describe(".clear()", () => {
		it("should remove all entries", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("a", "1")
			map.set("b", "2")
			map.set("c", "3")

			map.clear()

			expect(map.has("a")).toBe(false)
			expect(map.has("b")).toBe(false)
			expect(map.has("c")).toBe(false)
		})

		it("should allow setting new values after clear", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "old")
			map.clear()
			map.set("key", "new")
			expect(map.get("key")).toBe("new")
		})
	})

	describe("options.getRefreshesTTL", () => {
		it("get refreshes ttl by default", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(800)
			map.get("key")
			vi.advanceTimersByTime(300)
			expect(map.has("key")).toBe(true)
			vi.advanceTimersByTime(701)
			expect(map.has("key")).toBe(false)
		})

		it("get does not refresh ttl when getRefreshesTTL is false", () => {
			const map = createTTLMap<string, string>({ ttl: 1000, getRefreshesTTL: false })
			map.set("key", "value")
			vi.advanceTimersByTime(800)
			map.get("key")
			vi.advanceTimersByTime(800)
			expect(map.has("key")).toBe(false)
		})

		it("get uses the ttl passed to set", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value", 500)
			vi.advanceTimersByTime(400)
			map.get("key")
			vi.advanceTimersByTime(500)
			expect(map.peek("key")).toBe("value")
			vi.advanceTimersByTime(1)
			expect(map.has("key")).toBe(false)
		})
	})

	describe("cleanup", () => {
		it("should only run one timer while the map has entries", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			expect(vi.getTimerCount()).toBe(0)

			map.set("short", "value")
			vi.advanceTimersByTime(4000)
			map.set("long", "value", 5000)
			expect(vi.getTimerCount()).toBe(1)

			vi.advanceTimersByTime(1000)
			expect(map.peek("long")).toBe("value")
			expect(vi.getTimerCount()).toBe(1)

			vi.advanceTimersByTime(5000)
			expect(vi.getTimerCount()).toBe(0)
		})

		it("should stop the timer when the last key is deleted", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("a", "1")
			map.set("b", "2")

			map.delete("a")
			expect(vi.getTimerCount()).toBe(1)
			map.delete("b")
			expect(vi.getTimerCount()).toBe(0)
		})

		it("should restart the timer on set after clear", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "old")
			map.clear()
			expect(vi.getTimerCount()).toBe(0)

			map.set("key", "new")
			expect(vi.getTimerCount()).toBe(1)
		})

		it("should stop the timer when get removes the last expired key", () => {
			const map = createTTLMap<string, string>({ ttl: 1000 })
			map.set("key", "value")
			vi.advanceTimersByTime(1001)
			expect(map.get("key")).toBeNull()
			expect(vi.getTimerCount()).toBe(0)
		})
	})
})
