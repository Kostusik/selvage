import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Integration tests write to their own database and never touch development data.
    env: { NODE_ENV: 'test', DB_NAME: 'selvage_test' },
    testTimeout: 20_000,
    hookTimeout: 30_000,
  },
});
