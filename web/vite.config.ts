import { fileURLToPath, URL } from 'node:url';
import { defineConfig, defaultClientConditions } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// @ts-expect-error 빌드 도구용 JS 스크립트 (타입 없음)
import { copyOcrData } from './scripts/copy-ocr-data.mjs';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // 캡처로 가져오기(OCR) 파일을 public/ocr/로 복사. dev 서버를 켤 때와 build 때마다 (빠뜨리면 글자 읽기가 멈춤)
    { name: 'ocr-data', buildStart: () => void copyOcrData() },
  ],
  resolve: {
    // 공용 패키지(@household-ledger/shared)는 빌드 없이 TS 원본을 바로 쓴다 ("source" 조건)
    conditions: ['source', ...defaultClientConditions],
    // shadcn/ui 경로: "@/components/ui/button" → src/components/ui/button
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
});
