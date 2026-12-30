// 캡처로 가져오기(OCR)에 필요한 파일을 node_modules에서 public/ocr/로 복사한다.
// 외부 CDN에서 받지 않고 이 앱이 직접 제공하려는 것 (캡처는 브라우저 밖으로 나가지 않음).
// public/ocr/은 git에 넣지 않는다 (vite.config.ts의 플러그인이 dev 서버·build 때마다 만든다).
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'ocr');

export function copyOcrData() {
  mkdirSync(out, { recursive: true });
  const pkg = (name) => dirname(require.resolve(`${name}/package.json`));
  const files = [
    [join(pkg('tesseract.js'), 'dist', 'worker.min.js'), 'worker.min.js'],
    ...['', 'simd-', 'relaxedsimd-'].map((v) => [
      join(pkg('tesseract.js-core'), `tesseract-core-${v}lstm.wasm.js`),
      `tesseract-core-${v}lstm.wasm.js`,
    ]),
    // 한국어는 큰 모델(4.0.0)이 글자 사이 띄어쓰기·누락이 적었다. 영어는 KB·GS25 같은 글자용.
    // 언어 데이터는 압축을 풀어 둔다. .gz 그대로 두면 vite 개발 서버가 Content-Encoding: gzip으로 보내서
    // 브라우저가 먼저 풀어 버리고, tesseract가 한 번 더 풀려다 멈춘다 (ocr.ts는 gzip: false)
    [join(pkg('@tesseract.js-data/kor'), '4.0.0', 'kor.traineddata.gz'), 'kor.traineddata'],
    [join(pkg('@tesseract.js-data/eng'), '4.0.0_best_int', 'eng.traineddata.gz'), 'eng.traineddata'],
  ];
  for (const [from, name] of files) {
    if (!existsSync(from)) throw new Error(`OCR 파일이 없어요: ${from} (npm install을 다시 해 주세요)`);
    const to = join(out, name);
    // 이미 있으면 건너뜀 (dev 서버 켤 때마다 다시 복사하지 않게). 원본이 더 새로우면 다시 만든다
    if (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs) continue;
    if (from.endsWith('.gz') && !name.endsWith('.gz')) writeFileSync(to, gunzipSync(readFileSync(from)));
    else copyFileSync(from, to);
  }
  return files.length;
}

// node scripts/copy-ocr-data.mjs 로 직접 실행할 때 (vite.config.ts의 플러그인도 같은 함수를 부른다)
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(`OCR 파일 ${copyOcrData()}개 → public/ocr/`);
}
