import { fileURLToPath, URL } from 'node:url';
import { defineConfig, defaultClientConditions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    // 공용 패키지(@household-ledger/shared)는 빌드 없이 TS 원본을 바로 쓴다 ("source" 조건)
    conditions: ['source', ...defaultClientConditions],
    // shadcn/ui 경로: "@/components/ui/button" → src/components/ui/button
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
});
