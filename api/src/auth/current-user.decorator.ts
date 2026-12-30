import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

export interface AuthUser {
  id: string;
  email: string;
  /** 데모 계정인지 (이메일이 DEMO_EMAIL과 같음). DemoPolicy가 쓴다 */
  isDemo: boolean;
}

/**
 * 로그인한 사용자. 가드가 JWT에서만 채운다.
 * 요청 본문이나 쿼리의 userId는 절대 쓰지 않는다.
 */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): AuthUser => {
  const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
  if (!req.user) throw new Error('CurrentUser: 인증 가드를 거치지 않은 요청이에요.');
  return req.user;
});
