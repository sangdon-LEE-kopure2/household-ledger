/**
 * 로그인 토큰(JWT) 보관. 이 브라우저의 localStorage에 둔다.
 * 다른 코드는 localStorage를 직접 만지지 않고 여기 함수만 쓴다.
 * 장단점(XSS에 노출될 수 있음 등)은 CLAUDE.md의 "로그인 토큰 보관" 참고.
 */
export const TOKEN_KEY = 'household-ledger:token';

export const loadToken = (): string | null => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string): void => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = (): void => localStorage.removeItem(TOKEN_KEY);
