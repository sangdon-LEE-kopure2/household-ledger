import { defineConfig } from 'vitest/config';

// 화면(vite.config.ts)과 따로 둔다: 테스트에는 Tailwind·OCR 파일 복사가 필요 없다
export default defineConfig({
  resolve: { conditions: ['source'] },
  test: { include: ['test/**/*.test.ts'] },
});
