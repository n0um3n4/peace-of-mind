import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
/** GitHub Pages puts a project into a folder like this one, so this is where the tests look for it as well. */
const FOLDER = '/peace-of-mind/';
const HOME = `http://127.0.0.1:${PORT}${FOLDER}`;
const isCI = process.env['CI'] !== undefined;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  // Nothing here depends on chance or on another computer, so a test that fails once is a problem. Machines that run
  // tests for everybody are sometimes overloaded, though. Playwright still reports such a test as flaky.
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'dot',
  use: {
    baseURL: HOME,
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    // Storing the whole app for offline use would only slow the tests down. offline.spec.ts switches it on.
    serviceWorkers: 'block',
  },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: {
    // What is tested is the finished page, not the development server.
    command: `npm run build && npx vite preview --host 127.0.0.1 --port ${PORT} --strictPort --base ${FOLDER}`,
    url: HOME,
    reuseExistingServer: !isCI,
  },
});
