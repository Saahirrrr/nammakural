import { defineConfig } from '@playwright/test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

if (!process.env.NK_TEST_DATA_DIR) {
  const temporary = mkdtempSync(join(tmpdir(), 'nk-browser-'));
  process.env.NK_TEST_DATA_DIR = temporary;
  process.on('exit', () => rmSync(temporary, { recursive: true, force: true }));
}

export default defineConfig({
  testDir: './test',
  testMatch: '*.spec.js',
  workers: 1,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:3100',
    launchOptions: { executablePath: process.env.NK_CHROME_PATH || undefined }
  },
  webServer: {
    command: 'node src/server.js',
    url: 'http://127.0.0.1:3100/health',
    env: { PORT: '3100', DATA_DIR: process.env.NK_TEST_DATA_DIR, SEED_DEMO: '0' },
    reuseExistingServer: false
  }
});
