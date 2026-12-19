export function checkNumber(name: string, value: number): number {
	if (Number.isNaN(value)) throw new RangeError(`${name} cannot be NaN`)
	return value
}

export function getConcurrency(value?: number): number {
	const concurrency = value ?? Math.round(navigator.hardwareConcurrency / 1.5)
	return concurrency === 0 ? Infinity : checkNumber("concurrency", concurrency)
}
