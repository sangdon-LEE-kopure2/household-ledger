import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export interface AuthUser {
  id: string;
  email: string;
}

/**
 * 로그인한 사용자. 가드가 인증 정보(②단계: x-dev-user 헤더, ③단계: JWT)에서만 채운다.
 * 요청 본문이나 쿼리의 userId는 절대 쓰지 않는다.
 */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!req.user) throw new Error('CurrentUser: 인증 가드를 거치지 않은 요청이에요.');
  return req.user;
});
