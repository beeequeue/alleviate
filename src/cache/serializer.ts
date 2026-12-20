const ids = new WeakMap<WeakKey, number>()
let nextId = 0

function stringKey(value: string, type = "s"): string {
	// Prefix the length so separators in the value don't need escaping.
	return `${type}${value.length}:${value}`
}

function referenceKey(value: WeakKey): string {
	if (typeof value === "symbol") {
		const key = Symbol.keyFor(value)
		if (key != null) return stringKey(key, "symbol")
	}

	let id = ids.get(value)
	if (id == null) {
		id = ++nextId
		ids.set(value, id)
	}
	return `#${id}`
}

function objectKeys(value: object): (string | symbol)[] {
	const names = Object.getOwnPropertyNames(value)
	const symbols = Object.getOwnPropertySymbols(value)
	const keys = names.length > 1 ? names.toSorted() : names
	if (symbols.length === 0) return keys

	// Sort before visiting values so shared references get the same indices.
	const sorted = symbols.toSorted((a, b) => {
		if (a === b) return 0
		return referenceKey(a) < referenceKey(b) ? -1 : 1
	})
	return [...keys, ...sorted]
}

export function serializeArgs(args: unknown[]): unknown {
	// Keep primitive keys usable in custom Maps. Reserve a leading NUL for serialized keys.
	if (args.length === 1) {
		const arg = args[0]
		if (typeof arg === "string") return arg.startsWith("\0") ? `\0${arg}` : arg
		if (Object.is(arg, -0)) return "\0-0"
		if (arg == null || typeof arg !== "object") return arg
	}

	return serializeComposite(args)
}

function serializeComposite(args: unknown[]): string {
	// Most calls have at most one object. Keep its index (0) without allocating a Map.
	let first: object | null = null
	let seen: Map<object, number> | undefined

	function serializeList(items: unknown[]): string {
		let result = "["
		const length = items.length
		for (let i = 0; i < length; i++) {
			if (i > 0) result += ","
			result += serialize(items[i])
		}
		return result + "]"
	}

	function serialize(value: unknown): string {
		if (typeof value === "string") return stringKey(value)
		if (typeof value === "bigint") return `${value}n`
		if (typeof value === "function" || typeof value === "symbol") return referenceKey(value)
		if (value == null || typeof value !== "object") {
			return Object.is(value, -0) ? "-0" : String(value)
		}

		if (first == null) {
			first = value
		} else if (first === value) {
			return "@0"
		} else {
			seen ??= new Map()
			const index = seen.get(value)
			if (index != null) return `@${index}`
			seen.set(value, seen.size + 1)
		}

		const proto = Object.getPrototypeOf(value)
		if (proto !== Object.prototype && proto != null && proto !== Array.prototype) {
			if (value instanceof Date) return `date:${value.getTime()}`
			if (value instanceof RegExp) return stringKey(value.toString(), "regexp")
			if (value instanceof Set) return `set:[${Array.from(value, serialize).join(",")}]`
			if (value instanceof Map) return `map:[${Array.from(value, serialize).join(",")}]`
			return referenceKey(value)
		}

		const isArray = Array.isArray(value)
		const keys = isArray ? Reflect.ownKeys(value) : objectKeys(value)
		// Dense arrays without extra properties have only their indices followed by "length".
		if (isArray && keys.length === value.length + 1 && keys[value.length] === "length") {
			return "array:" + serializeList(value)
		}

		const type = isArray ? "array" : proto == null ? "record" : "object"
		let result = type + ":{"
		for (let i = 0; i < keys.length; i++) {
			const key = keys[i]!
			if (i > 0) result += ","
			result += serialize(key) + ":" + serialize(Reflect.get(value, key))
		}
		return result + "}"
	}

	return "\0" + serializeList(args)
}
