import { CanActivate, ExecutionContext, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { UsersService } from '../me/users.service.js';
import type { AuthUser } from './current-user.decorator.js';
import { IS_PUBLIC } from './public.decorator.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 모든 요청에 걸리는 인증 가드.
 * - ②단계(AUTH_MODE=dev, 로컬 전용): `x-dev-user: 이메일` 헤더로 사용자를 구분한다. 없으면 만든다.
 * - ③단계에서 JWT 검증으로 바꾼다. 컨트롤러·서비스는 그대로 @CurrentUser만 쓴다.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly users: UsersService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx
      .switchToHttp()
      .getRequest<{ headers: Record<string, string | undefined>; user?: AuthUser }>();

    if (this.config.authMode === 'dev') {
      const email = req.headers['x-dev-user']?.trim().toLowerCase();
      if (!email || !EMAIL.test(email))
        throw new UnauthorizedException('x-dev-user 헤더(이메일)가 필요해요.');
      const user = await this.users.findOrCreateDevUser(email);
      req.user = { id: user.id, email: user.email };
      return true;
    }

    throw new UnauthorizedException('로그인이 필요해요.');
  }
}
