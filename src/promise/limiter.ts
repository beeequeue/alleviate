import { withResolvers } from "../ponyfills/promise-withresolvers.ts"
import { type GenericFn, type QueueItem, timeoutPromise } from "../util.ts"

import { checkNumber, getConcurrency } from "./options.ts"

type LimiterStatus = "idle" | "running" | "blocking"

export interface Limiter<Timeout = false> {
	readonly state: LimiterStatus
	readonly pool: number
	readonly queue: number

	/**
	 * Add a function to the queue to be executed as soon as possible.
	 *
	 * @param fn The function to run. An `AbortSignal` is be passed to the function if `timeout` is set.
	 *
	 * @example
	 * ```ts
	 * const result = await limiter.run(() => fetch("https://example.com"))
	 * ```
	 *
	 * @example
	 * With timeout and `AbortSignal`
	 * ```ts
	 * const limiter = createLimiter({ timeout: 1000 })
	 * const result = await limiter.run((signal) => fetch("https://example.com", { signal }))
	 * ```
	 */
	readonly run: <Return>(
		fn: (...args: Timeout extends true ? [AbortSignal] : []) => Promise<Return>,
	) => Promise<Return>
	readonly wrap: <Fn extends GenericFn>(fn: Fn) => (...args: Parameters<Fn>) => ReturnType<Fn>
}

export interface LimiterOptions {
	/** How many functions can be running concurrently. Set to `0` for no limit. */
	concurrency?: number
	/** How large the pool can be. Defaults to `concurrency`. Set to `0` to disable rate limiting. */
	pool?: number
	/** How big the initial pool is. Defaults to `pool`. Set to `0` to wait for the first refill. */
	initial?: number
	/** How much is added every `refillInterval`. Defaults to `pool`. Set to `0` to disable rate limiting. */
	refill?: number
	/** How often in ms `refill` is added to the pool. Defaults to `1000`. Set to `0` to disable rate limiting. */
	refillInterval?: number
	/** Whether to refill the pool past `pool`. Defaults to `false`. */
	refillOverLimit?: boolean
	/** Reject the promise after `timeout` ms. Omit or set to `0` for no timeout. */
	timeout?: number
}

export function createLimiter<Options extends LimiterOptions>(
	opts: Options = {} as never,
): Limiter<Options["timeout"] extends number ? true : false> {
	const concurrency = getConcurrency(opts.concurrency)
	const limit = checkNumber("pool", opts.pool ?? concurrency)
	const initial = checkNumber("initial", opts.initial ?? limit)
	const refill = checkNumber("refill", opts.refill ?? limit)
	const refillInterval = checkNumber("refillInterval", opts.refillInterval ?? 1000)
	const timeout = opts.timeout == null ? null : checkNumber("timeout", opts.timeout)
	const rateLimited = limit !== 0 && refill !== 0 && refillInterval !== 0

	let pool = rateLimited ? initial : Infinity
	let active = 0
	let lastExecution = Date.now()
	let refillTimer: ReturnType<typeof setTimeout> | null = null

	let state: LimiterStatus = "idle"
	const queue: QueueItem[] = []

	function updateState() {
		if (queue.length > 0 && (pool === 0 || active >= concurrency)) {
			state = "blocking"
		} else if (active > 0) {
			state = "running"
		} else {
			state = "idle"
		}
	}

	function refillPool(now = Date.now()) {
		if (!rateLimited) return

		const elapsed = now - lastExecution
		const intervals = Math.floor(elapsed / refillInterval)

		if (intervals === 0) return

		const amount = intervals * refill

		pool = opts.refillOverLimit ? pool + amount : Math.min(pool + amount, limit)

		// Preserve any partial interval instead of resetting it.
		lastExecution += intervals * refillInterval
	}

	function scheduleRefill() {
		if (refillTimer != null || queue.length === 0 || pool > 0 || active >= concurrency) {
			return
		}

		const elapsed = Date.now() - lastExecution
		const delay = Math.max(0, refillInterval - elapsed)

		refillTimer = setTimeout(() => {
			refillTimer = null
			advance()
		}, delay)
	}

	function advance() {
		refillPool()

		while (queue.length !== 0 && pool > 0 && active < concurrency) {
			pool--
			active++
			lastExecution = Date.now()

			void executeQueueFn()
		}

		scheduleRefill()
		updateState()
	}

	async function executeQueueFn() {
		const { fn, resolve, reject } = queue.shift()!

		const controller = timeout != null ? new AbortController() : null
		const timer = timeout != null && timeout !== 0 ? timeoutPromise(timeout) : null

		try {
			const result = controller == null ? fn() : fn(controller.signal)
			resolve(await (timer == null ? result : Promise.race([result, timer.promise])))
		} catch (error) {
			controller?.abort()
			reject(error)
		} finally {
			timer?.cancel()
			active--
			advance()
		}
	}

	const run: Limiter["run"] = (fn) => {
		const { promise, resolve, reject } = withResolvers<ReturnType<typeof fn>>()

		queue.push({ fn, resolve, reject })
		advance()

		return promise as ReturnType<typeof fn>
	}

	const wrap: Limiter["wrap"] =
		(fn) =>
		// @ts-expect-error: types aren't good enough to handle it
		async (...args: any[]) =>
			run(() => fn(...args))

	return {
		get state() {
			return state
		},
		get pool() {
			refillPool()
			return pool
		},
		get queue() {
			return queue.length
		},
		run,
		wrap,
	}
}
