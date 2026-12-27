import { withResolvers } from "../ponyfills/promise-withresolvers.ts"
import type { GenericFn, QueueItem } from "../util.ts"

import { getConcurrency } from "./options.ts"

type QueueStatus = "idle" | "running" | "blocking"

export interface Queue {
	readonly state: QueueStatus
	readonly concurrency: number
	readonly queue: number

	/**
	 * Add a function to the queue to be executed as soon as possible.
	 *
	 * @param fn The function to run. An `AbortSignal` is be passed to the function if `timeout` is set.
	 *
	 * @example
	 * ```ts
	 * const result = await queue.run(() => fetch("https://example.com"))
	 * ```
	 *
	 * @example
	 * With timeout and `AbortSignal`
	 * ```ts
	 * const queue = createQueue({ timeout: 1000 })
	 * const result = await queue.run((signal) => fetch("https://example.com", { signal }))
	 * ```
	 */
	readonly run: <Return>(fn: () => Promise<Return>) => Promise<Return>
	readonly wrap: <Fn extends GenericFn>(fn: Fn) => (...args: Parameters<Fn>) => ReturnType<Fn>
}

export interface QueueOptions {
	/** How many functions can be running concurrently. Set to `0` for no limit. */
	concurrency?: number
}

export function createQueue(opts: QueueOptions = {}): Queue {
	const concurrency = getConcurrency(opts.concurrency)
	let active = 0

	let state: QueueStatus = "idle"
	const queue: QueueItem[] = []

	function updateState() {
		if (active === 0) {
			state = "idle"
		} else if (active < concurrency) {
			state = "running"
		} else if (active >= concurrency) {
			state = "blocking"
		}
	}

	function advance() {
		while (queue.length !== 0 && active < concurrency) {
			active++
			void executeQueueFn()
		}

		updateState()
	}

	async function executeQueueFn() {
		const { fn, resolve, reject } = queue.shift()!

		try {
			resolve(await fn())
		} catch (error) {
			reject(error)
		}

		active--
		advance()
	}

	const run: Queue["run"] = (fn) => {
		const { promise, resolve, reject } = withResolvers<ReturnType<typeof fn>>()

		queue.push({ fn, resolve, reject })

		advance()

		return promise as ReturnType<typeof fn>
	}

	const wrap: Queue["wrap"] =
		(fn) =>
		// @ts-expect-error: types aren't good enough to handle it
		async (...args: any[]) =>
			run(() => fn(...args))

	return {
		get state() {
			return state
		},
		get concurrency() {
			return concurrency
		},
		get queue() {
			return queue.length
		},
		run,
		wrap,
	}
}
