import { defineConfig, defaultClientConditions } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 공용 패키지(@household-ledger/shared)는 빌드 없이 TS 원본을 바로 쓴다 ("source" 조건)
  resolve: { conditions: ['source', ...defaultClientConditions] },
});
