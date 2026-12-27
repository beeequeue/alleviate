// TODO: Remove this ponyfill when we require Node 24+.
export function withResolvers<T>(): PromiseWithResolvers<T> {
	if (typeof Promise.withResolvers === "function") return Promise.withResolvers<T>()

	let resolve!: PromiseWithResolvers<T>["resolve"]
	let reject!: PromiseWithResolvers<T>["reject"]

	const promise = new Promise<T>((res, rej) => {
		resolve = res
		reject = rej
	})

	return { promise, resolve, reject }
}
