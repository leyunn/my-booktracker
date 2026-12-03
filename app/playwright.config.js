const { defineConfig, devices } = require('@playwright/test');

const PORT = 9090;
// Installed Google Chrome by default; set PW_CHANNEL=chromium to use Playwright's bundled browser.
const channel = process.env.PW_CHANNEL || 'chrome';

module.exports = defineConfig({
  testDir: './e2e',
  testMatch: '*.spec.js',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, grep: /@mobile/ },
  ],
  webServer: {
    command: 'node e2e/server.js',
    url: `http://127.0.0.1:${PORT}/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
