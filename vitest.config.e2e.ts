import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Prepara la base stronger_test (Postgres de compose.yaml: `pnpm db:up`).
    globalSetup: ['./test/global-setup.ts'],
    // Los e2e comparten la misma base: uno a la vez.
    fileParallelism: false,
  },
});
