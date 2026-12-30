/**
 * NestJS API 서버와 통신하는 코드. [보관 중]
 * 지금 화면은 쓰지 않는다. 유료 AI(Claude)로 캡처를 읽던 버전이고,
 * 나중에 상용화할 때 다시 쓰려고 남겨 둔 것이다 (지우지 말 것).
 * 지금 캡처 읽기는 무료 OCR(lib/ocr.ts, 브라우저 안에서 처리)을 쓴다.
 */
import type { ScreenshotRow } from '@household-ledger/shared';

/**
 * API 서버 주소. web/.env.local의 VITE_API_URL (없으면 로컬 기본값).
 * 비밀값(AI 키 등)은 여기 두지 않는다. VITE_로 시작하는 값은 브라우저에 그대로 보인다.
 */
const API_URL = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:3000';
/** ②단계 개발용 사용자 (로그인 전까지). API가 AUTH_MODE=dev일 때만 통한다 */
const DEV_USER = (import.meta.env.VITE_DEV_USER as string | undefined) ?? 'local@example.com';

// 서버 오류를 화면에 보여 줄 한국어 메시지로 바꿔 던진다
export class ApiError extends Error {}

// POST 요청 공통 처리: 주소·헤더·JSON 변환·오류 메시지
async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-dev-user': DEV_USER },
      body: JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new ApiError('API 서버에 연결하지 못했어요. api 폴더에서 서버를 켰는지 확인해 주세요.');
  }
  // 응답이 JSON이 아니어도 멈추지 않게 null로
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = data?.message;
    throw new ApiError((Array.isArray(msg) ? msg.join(', ') : msg) || `요청이 실패했어요 (${res.status}).`);
  }
  return data as T;
}

export interface ScreenshotImage {
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp';
  /** base64 (data: 앞부분 없이) */
  data: string;
}

// 캡처 이미지를 서버로 보내 AI가 읽은 내역 줄을 받는다 (하루 횟수 제한은 서버에서)
export const readScreenshot = (
  body: { images: ScreenshotImage[]; cards: string[]; categories: string[]; today: string },
  signal?: AbortSignal,
) => post<{ rows: ScreenshotRow[]; dropped: number }>('/ai/read-screenshot', body, signal);
