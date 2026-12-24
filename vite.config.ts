import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [sveltekit({ preprocess: vitePreprocess(), adapter: adapter() })],
	// honor harness-assigned port (e.g. Claude preview); vite ignores PORT by default
	server: process.env.PORT ? { port: Number(process.env.PORT), strictPort: true } : undefined,
	// the only chunk over the default 500 kB is mathjs (~730 kB, ~200 kB gzipped),
	// which is a dynamic import fetched after first paint (engine.ts)
	build: { chunkSizeWarningLimit: 750 },
	test: {
		include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
		environment: 'node'
	}
});
