import { defineConfig } from "tsdown"

export default defineConfig({
	entry: [
		"src/index.ts",
		"src/cache/dataloader.ts",
		"src/cache/lru.ts",
		"src/cache/memoize.ts",
		"src/cache/ttl-map.ts",
		"src/promise/limiter.ts",
		"src/promise/queue.ts",
	],
	outDir: "dist",
	exports: true,
	fixedExtension: true,

	env: { TEST: false },

	target: ["baseline-widely-available", "node22.11"],
	format: "esm",
	platform: "neutral",
	minify: "dce-only",
	dts: { generator: "oxc" },
	unbundle: true,
	outputOptions: {
		comments: { jsdoc: false }, // removes jsdoc comments from JS output, keeps them in TS
	},

	publint: true,
})
