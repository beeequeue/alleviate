import * as fc from "fast-check"
import { describe, expect, it } from "vitest"

import { serializeArgs } from "./serializer.ts"

describe("serializeArgs", () => {
	it("keeps string arguments and object properties separate", () => {
		expect(serializeArgs(["red", "sky"])).not.toBe(serializeArgs(["reds", "ky"]))
		expect(serializeArgs(["a,b", "c"])).not.toBe(serializeArgs(["a", "b,c"]))
		expect(serializeArgs(['a","b', "c"])).not.toBe(serializeArgs(["a", 'b","c']))
		expect(serializeArgs([{ a: "red", b: "bsky" }])).not.toBe(
			serializeArgs([{ a: "redbs", b: "ky" }]),
		)
	})

	it("distinguishes an array from separate arguments and strings", () => {
		const inputs = [[1, 2], [[1, 2]], ["an1n2"], ["[1,2]"], [], [[]]]
		expect(new Set(inputs.map(serializeArgs)).size).toBe(inputs.length)
	})

	it("preserves primitive types both alone and inside arrays", () => {
		const values = [
			null,
			void 0,
			NaN,
			Infinity,
			-Infinity,
			0,
			-0,
			"\0-0",
			1,
			1n,
			"1",
			Symbol("a"),
			Symbol("a"),
			Symbol.for("a"),
		]
		expect(new Set(values.map((value) => serializeArgs([value]))).size).toBe(values.length)
		expect(new Set(values.map((value) => serializeArgs([[value]]))).size).toBe(values.length)
	})

	it("compares callbacks by reference", () => {
		const callback = Math.max.bind(null, 2)
		const key = serializeArgs([2, callback])
		expect(serializeArgs([2, callback])).toBe(key)
		expect(serializeArgs([2, Math.max.bind(null, 2)])).not.toBe(key)
	})

	it("matches objects by value regardless of property order", () => {
		expect(serializeArgs([{ a: 1, b: ["two"] }])).toBe(serializeArgs([{ b: ["two"], a: 1 }]))
	})

	it("handles circular references", () => {
		const obj: { self?: object } = {}
		obj.self = obj
		expect(serializeArgs([obj])).toBe(serializeArgs([structuredClone(obj)]))
		expect(serializeArgs([obj])).not.toBe(serializeArgs([{ self: {} }]))
	})

	it("tracks shared references across arguments and array elements", () => {
		const a = { id: 1 }
		const b = { id: 1 }
		const args = [a, [b, a, b]]
		const key = serializeArgs(args)
		expect(serializeArgs(structuredClone(args))).toBe(key)
		expect(serializeArgs([a, [b, b, a]])).not.toBe(key)
		expect(serializeArgs([a, [b, { id: 1 }, b]])).not.toBe(key)
	})

	it("includes extra array properties even when one replaces a missing index", () => {
		const dense = ["a", "b"]
		const sparse = Object.assign(["a"], { extra: "b" })
		sparse.length = 2
		const hidden = Object.defineProperty([...dense], "extra", { value: "b" })
		const tagged = Object.assign([...dense], { [Symbol("extra")]: "b" })
		const values = [dense, sparse, hidden, tagged, ["a", void 0]]
		expect(new Set(values.map((value) => serializeArgs([value]))).size).toBe(values.length)
	})

	it("keeps built-in types and sparse arrays distinct", () => {
		const sparse: unknown[] = []
		sparse.length = 1
		const values = [{}, [], sparse, [void 0], new Set(), new Map(), new Date(0), /a/]
		expect(new Set(values.map((value) => serializeArgs([value]))).size).toBe(values.length)
		expect(serializeArgs([new Date(0)])).toBe(serializeArgs([new Date(0)]))
	})

	describe("fuzz", () => {
		const text = fc.string({ unit: "binary" })
		const value = fc.anything({
			maxDepth: 3,
			maxKeys: 4,
			withBigInt: true,
			withDate: true,
			withMap: true,
			withSet: true,
			withSparseArray: true,
		})

		it("distinguishes different splits of the same text", () => {
			return fc.assert(
				fc.property(text, text, (a, b) => {
					for (const sep of ["s", ",", '","', ":", "\0", "][", "s1:", ",s:"]) {
						const left = [a + sep, b]
						const right = [a, sep + b]
						expect(serializeArgs(left)).not.toBe(serializeArgs(right))
						expect(serializeArgs([left])).not.toBe(serializeArgs([right]))
					}
				}),
			)
		})

		it("detects string substitutions that preserve the string and array lengths", () => {
			return fc.assert(
				fc.property(text, text, (prefix, suffix) => {
					const items = [`${prefix}a${suffix}`]
					const key = serializeArgs([items])
					items[0] = `${prefix}b${suffix}`
					expect(serializeArgs([items])).not.toBe(key)
				}),
			)
		})

		it("matches fresh copies of nested arguments but not an extra array wrapper", () => {
			return fc.assert(
				fc.property(fc.array(value, { maxLength: 5 }), (args) => {
					const key = serializeArgs(args)
					expect(serializeArgs(structuredClone(args))).toBe(key)
					expect(serializeArgs([args])).not.toBe(key)
				}),
			)
		})

		it("tracks changes to an array even when its reference stays the same", () => {
			return fc.assert(
				fc.property(value, value, (first, second) => {
					const items = [first]
					const key = serializeArgs([items])
					items.push(second)
					expect(serializeArgs([items])).not.toBe(key)
					items.pop()
					expect(serializeArgs([items])).toBe(key)
				}),
			)
		})

		it("distinguishes a hole from an explicit undefined at any position", () => {
			return fc.assert(
				fc.property(fc.array(text), fc.array(text), (before, after) => {
					const sparse = [...before]
					sparse.length++
					sparse.push(...after)
					expect(serializeArgs([sparse])).not.toBe(serializeArgs([[...sparse]]))
				}),
			)
		})

		it("detects a change to a single nested value", () => {
			return fc.assert(
				fc.property(fc.array(text, { minLength: 1, maxLength: 5 }), (path) => {
					const leaf = { enabled: false }
					let root: unknown = leaf
					for (const name of path) root = { [name]: [root] }

					const key = serializeArgs([root])
					leaf.enabled = true
					expect(serializeArgs([root])).not.toBe(key)
				}),
			)
		})

		it("detects renamed properties even when the value stays the same", () => {
			return fc.assert(
				fc.property(text, value, (name, item) => {
					const key = serializeArgs([{ [`${name}a`]: item }])
					expect(serializeArgs([{ [`${name}b`]: item }])).not.toBe(key)
				}),
			)
		})

		it("ignores the insertion order of object properties", () => {
			const record = fc.dictionary(text, value, { minKeys: 2, maxKeys: 5, noNullPrototype: true })
			return fc.assert(
				fc.property(record, (obj) => {
					const reversed = Object.fromEntries(Object.entries(obj).toReversed())
					expect(serializeArgs([reversed])).toBe(serializeArgs([obj]))
				}),
			)
		})

		it("ignores symbol insertion order but distinguishes symbols with the same description", () => {
			return fc.assert(
				fc.property(text, value, (description, item) => {
					const a = Symbol(description)
					const b = Symbol(description)
					const shared = { item }
					const key = serializeArgs([{ [a]: shared, [b]: [shared] }])

					expect(serializeArgs([{ [b]: [shared], [a]: shared }])).toBe(key)
					expect(serializeArgs([{ [a]: [shared], [b]: shared }])).not.toBe(key)
				}),
			)
		})

		it("distinguishes maps with different keys or values", () => {
			return fc.assert(
				fc.property(text, fc.integer(), (name, n) => {
					const key = serializeArgs([new Map([[name, n]])])
					expect(serializeArgs([new Map([[name, n + 1]])])).not.toBe(key)
					expect(serializeArgs([new Map([[`${name}!`, n]])])).not.toBe(key)
				}),
			)
		})

		it("distinguishes sets of the same size with different members", () => {
			return fc.assert(
				fc.property(text, (name) => {
					const key = serializeArgs([new Set([`${name}a`])])
					expect(serializeArgs([new Set([`${name}b`])])).not.toBe(key)
				}),
			)
		})

		it("distinguishes dates one millisecond apart", () => {
			return fc.assert(
				fc.property(fc.integer(), (ms) => {
					expect(serializeArgs([new Date(ms)])).not.toBe(serializeArgs([new Date(ms + 1)]))
				}),
			)
		})

		it("distinguishes regular expressions with different patterns or flags", () => {
			return fc.assert(
				fc.property(fc.nat(), (n) => {
					const key = serializeArgs([new RegExp(`a${n}`)])
					expect(serializeArgs([new RegExp(`b${n}`)])).not.toBe(key)
					expect(serializeArgs([new RegExp(`a${n}`, "i")])).not.toBe(key)
				}),
			)
		})

		it("never confuses a serialized key with the same string passed as an argument", () => {
			return fc.assert(
				fc.property(value, value, (a, b) => {
					const key = serializeArgs([a, b])
					expect(serializeArgs([key])).not.toBe(key)
				}),
			)
		})
	})
})
