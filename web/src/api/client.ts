/**
 * NestJS API 서버와 통신하는 코드. 주소·토큰·JSON 변환·오류 문구를 여기서만 다룬다.
 * 화면은 이 파일을 직접 부르지 않고 hooks/useSession(로그인)과 storage/apiStore(내역)를 거친다.
 */
import type { LabelSettings, PeriodSettings, ScreenshotRow } from '@household-ledger/shared';

/**
 * API 서버 주소 (VITE_API_URL). 개발 모드에서만 로컬 기본값을 쓴다.
 * 비밀값은 여기 두지 않는다. VITE_로 시작하는 값은 브라우저에 그대로 보인다.
 */
const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') ||
  (import.meta.env.DEV ? 'http://localhost:3000' : '');

/** 이 시간 안에 답이 없으면 포기한다. 무료 서버가 잠들어 있으면 깨어나는 데 1분쯤 걸린다 */
const TIMEOUT_MS = 90_000;

/** 화면에 그대로 보여 줄 한국어 문구를 담은 오류. status는 HTTP 상태(서버에 못 닿았으면 0) */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

/** 어떤 오류든 화면에 보여 줄 문구로 */
export const errorText = (e: unknown): string =>
  e instanceof ApiError ? e.message : '문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';

/** 저장에 실패했을 때의 문구. 403(데모 계정 등)은 서버가 보낸 이유를 그대로 보여 준다 */
export const saveErrorText = (e: unknown): string =>
  e instanceof ApiError && e.status === 403 ? e.message : `저장하지 못했어요. ${errorText(e)}`;

// 서버가 한국어로 답하면 그 문구를 그대로 쓰고, 라이브러리의 영어 문구면 상태별 한국어로 바꾼다
function messageOf(status: number, data: unknown): string {
  const raw = (data as { message?: unknown } | null)?.message;
  const text = Array.isArray(raw) ? raw.join(', ') : typeof raw === 'string' ? raw : '';
  if (/[가-힣]/.test(text)) return text;
  if (status === 400) return '입력한 값이 올바르지 않아요. 확인해 주세요.';
  if (status === 401) return '로그인이 필요해요.';
  if (status === 403) return '이 작업을 할 수 없는 계정이에요.';
  if (status === 404) return '이미 지워졌거나 없는 내역이에요.';
  if (status === 413) return '한 번에 보내기에는 너무 커요. 파일을 나눠 주세요.';
  if (status === 429) return '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.';
  return `서버에 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요. (${status})`;
}

interface Options {
  body?: unknown;
  token?: string;
  signal?: AbortSignal;
}

async function request<T>(method: string, path: string, { body, token, signal }: Options = {}): Promise<T> {
  if (!API_URL) throw new ApiError('API 서버 주소(VITE_API_URL)가 설정되지 않았어요.');
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    if (timeout.aborted) throw new ApiError('서버가 답하지 않아요. 저장됐는지 확인한 뒤 다시 시도해 주세요.');
    throw new ApiError(
      import.meta.env.DEV
        ? '서버에 연결하지 못했어요. API 서버(npm run dev:api)가 켜져 있는지 확인해 주세요.'
        : '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.',
    );
  }
  // 204(삭제)나 JSON이 아닌 응답이어도 멈추지 않게 null로
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(messageOf(res.status, data), res.status);
  return data as T;
}

/** 로그인한 계정 (GET /me) */
export interface Me {
  id: string;
  email: string;
  name: string;
  /** 데모 계정이면 읽기 전용. 화면은 입력을 끄고, 서버도 쓰기를 403으로 막는다 */
  isDemo: boolean;
  period: PeriodSettings;
  labels: LabelSettings;
}

export interface AuthResult {
  accessToken: string;
  user: Me;
}

export const login = (body: { email: string; password: string }) =>
  request<AuthResult>('POST', '/auth/login', { body });
export const signup = (body: { email: string; password: string; name?: string }) =>
  request<AuthResult>('POST', '/auth/signup', { body });

export type Api = ReturnType<typeof createApi>;

/**
 * 토큰 하나에 묶인 API. 로그인할 때마다 새로 만든다.
 * → 계정을 바꾸는 사이에 늦게 나간 요청이 다른 계정에 저장되는 일이 없다.
 * onUnauthorized: 토큰이 만료됐거나 계정이 없어졌을 때(401)
 */
export function createApi(token: string, onUnauthorized: () => void) {
  const send = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    try {
      return await request<T>(method, path, { body, token });
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onUnauthorized();
      throw e;
    }
  };
  return {
    get: <T>(path: string) => send<T>('GET', path),
    post: <T>(path: string, body: unknown) => send<T>('POST', path, body),
    patch: <T>(path: string, body: unknown) => send<T>('PATCH', path, body),
    put: <T>(path: string, body: unknown) => send<T>('PUT', path, body),
    delete: (path: string) => send<null>('DELETE', path),
  };
}

// ---- AI 캡처 읽기 [보관 중] ----
// 지금 화면은 쓰지 않는다. 유료 AI(Claude)로 캡처를 읽던 버전이고, 상용화할 때 다시 쓰려고 남겨 둔 것 (지우지 말 것).
// 지금 캡처 읽기는 무료 OCR(lib/ocr.ts, 브라우저 안에서 처리)을 쓴다.

export interface ScreenshotImage {
  mediaType: 'image/png' | 'image/jpeg' | 'image/webp';
  /** base64 (data: 앞부분 없이) */
  data: string;
}

// 카드·카테고리는 서버에 저장된 내 목록을 쓴다. 서버에서 AI_ENABLED=true일 때만 열린다
export const readScreenshot = (
  token: string,
  body: { images: ScreenshotImage[]; today: string },
  signal?: AbortSignal,
) =>
  request<{ rows: ScreenshotRow[]; dropped: number }>('POST', '/ai/read-screenshot', { body, token, signal });
