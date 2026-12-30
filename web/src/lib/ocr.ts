import { createWorker, type Worker } from 'tesseract.js';

/**
 * 브라우저 안에서 캡처의 글자 읽기 (tesseract.js, 무료).
 * 필요한 파일은 이 앱이 /ocr/ 에서 직접 제공한다 (scripts/copy-ocr-data.mjs). 캡처는 밖으로 나가지 않는다.
 * 처음 한 번은 한국어 데이터(약 15MB)를 받느라 느리고, 그 뒤로는 브라우저에 저장된 것을 쓴다.
 */
// OCR 파일 주소 (예: http://localhost:5173/ocr/)
const base = () => new URL(`${import.meta.env.BASE_URL}ocr/`, location.href).href;

// OCR 작업자(Web Worker)는 만들기가 무거워서 한 번만 만들고 계속 쓴다.
// Promise로 들고 있어서, 준비 중에 또 불러도 같은 준비를 기다린다.
let worker: Promise<Worker> | null = null;

/** 읽기 준비가 안 될 때 화면에 그대로 보여 줄 문구 */
export class OcrError extends Error {}

/** OCR 파일이 제대로 있는지 먼저 확인 (없으면 dev 서버가 index.html을 대신 돌려줘서 끝없이 멈춘다) */
async function checkFiles() {
  for (const name of ['worker.min.js', 'kor.traineddata']) {
    const res = await fetch(base() + name, { method: 'HEAD' }).catch(() => null);
    if (!res?.ok || (res.headers.get('content-type') ?? '').includes('text/html')) {
      throw new OcrError(
        '글자 읽기 파일을 찾을 수 없어요. 터미널에서 개발 서버를 껐다가(Ctrl+C) npm run dev로 다시 켜 주세요.',
      );
    }
  }
}

/** 이 시간 안에 준비가 안 되면 멈춘 것으로 본다 (첫 준비는 보통 수 초~수십 초) */
const INIT_TIMEOUT_MS = 90_000;
const withTimeout = <T>(p: Promise<T>, ms: number, msg: string) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new OcrError(msg)), ms))]);
// 지금 진행률을 받을 함수. 준비 단계와 읽기 단계에서 바꿔 끼운다
let onProgress: ((p: number, status: string) => void) | null = null;

// ??= : 아직 없을 때만 만든다.
// kor + eng: 한국어 사용처와 영어·숫자가 섞여 있어서 둘 다 쓴다. gzip:false = 압축 안 한 데이터 파일 사용
function getWorker() {
  worker ??= checkFiles().then(() =>
    createWorker(['kor', 'eng'], 1, {
      workerPath: base() + 'worker.min.js',
      corePath: base(),
      langPath: base().replace(/\/$/, ''),
      gzip: false,
      logger: (m: { status: string; progress: number }) => onProgress?.(m.progress, m.status),
    }).then(async (w) => {
      // 사용처 이름 안의 띄어쓰기를 그대로 두고, 글자 사이에 엉뚱한 띄어쓰기가 끼지 않게
      await w.setParameters({ preserve_interword_spaces: '1' });
      return w;
    }),
  );
  // 준비에 실패하면 다음에 다시 시도할 수 있게 비운다
  worker.catch(() => (worker = null));
  return worker;
}

/**
 * 어두운 화면(다크 모드)이면 색을 뒤집어 밝은 바탕에 어두운 글자로 만든다. 작은 캡처는 키운다.
 * (흑백으로 바꾸면 오히려 회색 글자를 더 놓쳐서, 밝은 화면은 그대로 둔다)
 */
async function prepare(file: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(file);
  // 폭 900px 미만이면 키운다 (작은 글자는 OCR이 잘 못 읽는다)
  const scale = bmp.width < 900 ? 900 / bmp.width : 1;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const px = img.data;
  // 평균 밝기 계산 (속도를 위해 4픽셀마다 하나씩만 본다). 128 미만이면 어두운 화면
  let sum = 0;
  for (let i = 0; i < px.length; i += 16) sum += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
  if (sum / (px.length / 16) < 128) {
    for (let i = 0; i < px.length; i += 4) {
      px[i] = 255 - px[i];
      px[i + 1] = 255 - px[i + 1];
      px[i + 2] = 255 - px[i + 2];
    }
    ctx.putImageData(img, 0, 0);
  }
  return c;
}

/**
 * 캡처 여러 장의 글자를 차례로 읽는다.
 * progress: 0~1 (전체 기준), 처음 한 번은 데이터 받는 동안 status가 "loading"
 */
export async function readImages(
  files: Blob[],
  progress?: (p: number, status: 'loading' | 'reading') => void,
): Promise<string[]> {
  const out: string[] = [];
  // 준비 단계 진행률 (데이터 받기·불러오기)
  onProgress = (p, s) => progress?.(s.includes('recogniz') ? 0 : p * 0.99, 'loading');
  const w = await withTimeout(
    getWorker(),
    INIT_TIMEOUT_MS,
    '글자 읽기 준비가 너무 오래 걸려요. 페이지를 새로고침한 뒤 다시 시도해 주세요.',
  );
  for (let i = 0; i < files.length; i++) {
    // 읽기 단계 진행률: 몇 번째 캡처인지까지 합쳐 전체 0~1로
    onProgress = (p, s) => {
      if (s.includes('recogniz')) progress?.((i + p) / files.length, 'reading');
    };
    const { data } = await w.recognize(await prepare(files[i]));
    out.push(data.text);
  }
  onProgress = null;
  return out;
}
