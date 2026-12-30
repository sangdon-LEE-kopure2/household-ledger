import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import type { AuthUser } from './current-user.decorator.js';
import { DemoPolicy } from './demo-policy.js';
import { IS_PUBLIC } from './public.decorator.js';

/**
 * 모든 요청에 걸리는 인증 가드. `Authorization: Bearer <JWT>`에서만 사용자를 알아낸다.
 * 토큰이 없거나 위조·만료됐거나, 그 사이 삭제된 계정이면 이유를 구분하지 않고 401.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly demoPolicy: DemoPolicy,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [ctx.getHandler(), ctx.getClass()]);
    if (isPublic) return true;

    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = /^Bearer ([^\s]+)$/i.exec(req.headers.authorization ?? '')?.[1];
    const user = token ? await this.auth.authenticate(token) : null;
    if (!user) throw new UnauthorizedException('로그인이 필요해요.');

    this.demoPolicy.check(user, req.method);
    req.user = user;
    return true;
  }
}
