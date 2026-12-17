import codspeed from "@codspeed/vitest-plugin"
import { defineConfig } from "vitest/config"

export default defineConfig({
	test: {
		benchmark: { exclude: ["node_modules/", "dist/", ".delta/"] },
		exclude: ["node_modules/", "dist/", ".delta/"],
		testTimeout: 1500,
		experimental: { viteModuleRunner: false },
		env: { NODE_ENV: "test" },
		mockReset: true,
		restoreMocks: true,
	},

	plugins: [codspeed()],
})
