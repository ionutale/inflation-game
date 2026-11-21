import { defineConfig } from '@playwright/test';

// 4173 is the default; override when another preview already holds it.
const port = process.env.PLAYWRIGHT_PORT ?? '4173';

export default defineConfig({
	testDir: './e2e',
	timeout: 45_000,
	use: {
		baseURL: `http://127.0.0.1:${port}`,
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 2,
		hasTouch: true,
		isMobile: true
	},
	webServer: {
		command: `node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port ${port} --strictPort`,
		url: `http://127.0.0.1:${port}/`,
		reuseExistingServer: false,
		timeout: 30_000
	}
});
