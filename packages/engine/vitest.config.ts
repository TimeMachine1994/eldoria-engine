import { configDefaults, defineConfig } from 'vitest/config';

// Win-rate runs (many seeded auto-battles) live in tests/*.balance.test.ts and stay out of the default run.
export default defineConfig({
  test: {
    testTimeout: 30_000,
    ...(process.env.BALANCE
      ? { include: ['tests/**/*.balance.test.ts'] }
      : { include: ['tests/**/*.test.ts'], exclude: [...configDefaults.exclude, 'tests/**/*.balance.test.ts'] }),
  },
});
