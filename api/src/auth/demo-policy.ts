import { ForbiddenException, Injectable } from '@nestjs/common';
import type { AuthUser } from './current-user.decorator.js';

export const DEMO_READ_ONLY = '데모 계정은 읽기 전용이에요. 직접 입력해 보려면 회원가입해 주세요.';

/** 데이터를 바꾸지 않는 요청. 여기 없는 방식은 모두 쓰기로 본다 */
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * 데모 계정 정책을 적용하는 유일한 자리. 로그인한 모든 요청이 AuthGuard에서 여기를 지난다.
 * 데모 계정(DEMO_EMAIL)은 조회만 되고, 쓰기는 경로와 관계없이 403 (2026-12-30 결정).
 * 경로가 아니라 요청 방식으로 막으므로 새로 만드는 쓰기 경로도 저절로 막힌다.
 * → GET 경로에서는 데이터를 바꾸지 말 것.
 */
@Injectable()
export class DemoPolicy {
  check(user: AuthUser, method: string): void {
    if (user.isDemo && !READ_METHODS.has(method)) throw new ForbiddenException(DEMO_READ_ONLY);
  }
}
