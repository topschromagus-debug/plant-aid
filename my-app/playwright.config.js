import { defineConfig, devices } from '@playwright/test';

// E2E runs against the Firebase emulators (auth :9099, firestore :8080) and a
// Vite dev server in `emulator` mode, so no production data is touched.
//   npx firebase-tools emulators:start --only auth,firestore --project plantaid-57b6a
//   npx playwright test
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:5173', trace: 'retain-on-failure' },
  webServer: {
    command: 'npx vite --mode emulator --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
