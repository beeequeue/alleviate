export type TTLMap<Key, Value> = {
	/** Check if a value exists in the Map. Does not affect TTL. */
	has(key: Key): boolean
	/** Get a value from the Map. Refreshes TTL unless `getRefreshesTTL` was set to `false`. */
	get(key: Key): Value | null
	/** Get a value from the Map. Never affects TTL. */
	peek(key: Key): Value | null
	/** Set a value in the Map. */
	set(key: Key, value: Value, ttl?: number): void
	/** Delete a value from the Map. */
	delete(key: Key): void
	/** Delete all values from the Map. */
	clear(): void
}

type TTLMapOptions = {
	ttl: number
	/** Whether getting a value from the map refreshes its TTL. Defaults to `true`. */
	getRefreshesTTL?: boolean
}

type Entry<Value> = {
	value: Value
	ttl: number
	expiresAt: number
}

export function createTTLMap<Key, Value>(opts: TTLMapOptions): TTLMap<Key, Value> {
	const entries = new Map<Key, Entry<Value>>()
	let cleanupTimer: ReturnType<typeof setTimeout> | null = null

	function updateCleanupTimer() {
		if (entries.size === 0) {
			if (cleanupTimer != null) clearTimeout(cleanupTimer)
			cleanupTimer = null
		} else if (cleanupTimer == null) {
			cleanupTimer = setTimeout(cleanup, 5000)

			// don't keep the process alive in Node.js
			if (typeof cleanupTimer.unref === "function") cleanupTimer.unref()
		}
	}

	function cleanup() {
		cleanupTimer = null

		const now = Date.now()
		for (const [key, entry] of entries) {
			if (entry.expiresAt < now) entries.delete(key)
		}

		updateCleanupTimer()
	}

	function deleteKey(key: Key) {
		entries.delete(key)
		updateCleanupTimer()
	}

	function getEntry(key: Key, refreshTTL = false): Entry<Value> | null {
		const entry = entries.get(key)
		if (entry == null) return null

		const now = Date.now()
		if (entry.expiresAt < now) {
			deleteKey(key)
			return null
		}

		if (refreshTTL) entry.expiresAt = now + entry.ttl
		return entry
	}

	function has(key: Key): boolean {
		return getEntry(key) != null
	}

	function get(key: Key): Value | null {
		return getEntry(key, opts.getRefreshesTTL !== false)?.value ?? null
	}

	function peek(key: Key): Value | null {
		return getEntry(key)?.value ?? null
	}

	function set(key: Key, value: Value, ttl?: number) {
		const duration = ttl ?? opts.ttl
		entries.set(key, { value, ttl: duration, expiresAt: Date.now() + duration })
		updateCleanupTimer()
	}

	function clear() {
		entries.clear()
		updateCleanupTimer()
	}

	return {
		has,
		get,
		peek,
		set,
		delete: deleteKey,
		clear,
	} as const
}
