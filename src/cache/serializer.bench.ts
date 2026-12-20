import { test } from "vitest"

import { serializeArgs } from "./serializer.ts"

const cases: Record<string, (i: number) => unknown[]> = {
	string: (i) => [`user${i}`],
	number: (i) => [i],
	"two strings": (i) => ["red", `sky${i}`],
	"array of two strings": (i) => [["red", `sky${i}`]],
	"array of 100 numbers": (i) => [Array.from({ length: 100 }, (_, j) => i + j)],
	"single property": (i) => [{ id: i }],
	"flat object": (i) => [{ id: i, name: `user${i}`, active: true }],
	"nested object": (i) => [{ user: { id: i, active: true }, tags: ["red", "sky"], page: 2 }],
	"shared references": (i) => {
		const user = { id: i }
		return [{ author: user, reviewers: [user] }]
	},
}

for (const [name, createArgs] of Object.entries(cases)) {
	test(`serialize 1,000 keys: ${name}`, async ({ bench }) => {
		const inputs = Array.from({ length: 1_000 }, (_, i) => createArgs(i))
		const results: unknown[] = []

		await bench(`serializeArgs ${name}`, () => {
			for (let i = 0; i < inputs.length; i++) results[i] = serializeArgs(inputs[i]!)
		}).run()
	})
}
