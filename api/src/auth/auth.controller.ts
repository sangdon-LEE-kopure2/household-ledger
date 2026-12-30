import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { LoginDto, SignupDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { Public } from './public.decorator.js';

/** 같은 IP에서 정해진 시간 안에 부를 수 있는 횟수. 실패한 요청도 센다 */
export const LOGIN_LIMIT = { limit: 10, ttl: 60_000 };
export const SIGNUP_LIMIT = { limit: 5, ttl: 10 * 60_000 };

/** 회원가입·로그인. 로그인 전이라 열려 있는 대신 횟수를 제한한다 */
@Public()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Throttle({ default: SIGNUP_LIMIT })
  @Post('signup')
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Throttle({ default: LOGIN_LIMIT })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }
}
