/**
 * 로그인 상태를 맡는 훅.
 * - 앱을 열 때 저장된 토큰이 있으면 GET /me로 확인한다. 401이면 토큰을 지우고 로그인 화면으로.
 * - 서버에 연결하지 못한 것뿐이면 토큰을 지우지 않고 "다시 시도"를 보여 준다.
 * - 쓰는 도중에 401이 와도(만료) 로그인 화면으로 보낸다.
 * - 다른 탭에서 로그인·로그아웃하면 이 탭도 따라간다.
 */
import { useCallback, useEffect, useState } from 'react';
import { ApiError, createApi, errorText, type Api, type AuthResult, type Me } from '../api/client';
import { clearToken, loadToken, saveToken, TOKEN_KEY } from '../api/token';

export type Session =
  | { status: 'checking' }
  /** notice: 로그인 화면 위에 보여 줄 안내 (만료 등) */
  | { status: 'guest'; notice?: string }
  | { status: 'error'; message: string }
  | { status: 'in'; api: Api; me: Me };

const EXPIRED = '로그인이 만료됐어요. 다시 로그인해 주세요.';

export function useSession() {
  const [session, setSession] = useState<Session>({ status: 'checking' });
  // 값이 바뀌면 토큰을 처음부터 다시 확인한다 (다시 시도, 다른 탭의 변화)
  const [attempt, setAttempt] = useState(0);

  // 이 토큰으로 보낸 요청이 401을 받았을 때. 그 사이 다른 토큰으로 바뀌었으면 건드리지 않는다
  const expire = useCallback((token: string) => {
    if (loadToken() !== token) return;
    clearToken();
    setSession({ status: 'guest', notice: EXPIRED });
  }, []);

  useEffect(() => {
    const token = loadToken();
    if (!token) {
      setSession((s) => (s.status === 'guest' ? s : { status: 'guest' }));
      return;
    }
    let cancelled = false;
    setSession({ status: 'checking' });
    const api = createApi(token, () => expire(token));
    api
      .get<Me>('/me')
      .then((me) => !cancelled && setSession({ status: 'in', api, me }))
      .catch((e: unknown) => {
        if (cancelled || (e instanceof ApiError && e.status === 401)) return; // 401은 expire가 처리
        setSession({ status: 'error', message: errorText(e) });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt, expire]);

  const recheck = useCallback(() => setAttempt((n) => n + 1), []);

  // storage 이벤트는 "다른 탭"이 바꿨을 때만 온다. key가 null이면 전체 삭제
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY || e.key === null) recheck();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [recheck]);

  return {
    session,
    recheck,
    /** 로그인·회원가입 응답으로 들어간다 */
    enter: ({ accessToken, user }: AuthResult) => {
      saveToken(accessToken);
      setSession({ status: 'in', api: createApi(accessToken, () => expire(accessToken)), me: user });
    },
    logout: () => {
      clearToken();
      setSession({ status: 'guest' });
    },
    /** 기간 설정·카드 목록처럼 계정 정보가 바뀌었을 때 화면에 반영 */
    setMe: useCallback(
      (patch: Partial<Me>) =>
        setSession((s) => (s.status === 'in' ? { ...s, me: { ...s.me, ...patch } } : s)),
      [],
    ),
  };
}
