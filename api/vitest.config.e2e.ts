import { defineConfig } from 'vitest/config';

// e2e는 실제 DB(.env.test의 DATABASE_URL)에 붙어서 돈다. 테스트끼리 DB를 공유하므로 순서대로 실행.
export default defineConfig({
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    fileParallelism: false,
    setupFiles: ['./test/setup-env.ts'],
  },
});
