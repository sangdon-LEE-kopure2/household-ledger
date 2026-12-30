import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerModule } from '@nestjs/throttler';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { MeModule } from '../me/me.module.js';
import { AuthController, LOGIN_LIMIT } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { DemoPolicy } from './demo-policy.js';
import { PasswordService } from './password.service.js';

@Module({
  imports: [
    MeModule,
    JwtModule.registerAsync({
      inject: [APP_CONFIG],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtSecret,
        signOptions: { algorithm: 'HS256', expiresIn: config.jwtExpiresIn },
        // 알고리즘을 고정해서 alg를 바꿔치기한 토큰(none 등)을 받지 않는다
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    // 횟수는 서버 메모리에 센다. 서버를 여러 대로 늘리면 Redis 같은 공용 저장소로 바꿔야 한다
    ThrottlerModule.forRoot({
      throttlers: [LOGIN_LIMIT],
      errorMessage: '요청이 너무 많아요. 잠시 뒤 다시 시도해 주세요.',
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    DemoPolicy,
    // 모든 경로에 인증 가드. 열어 둘 곳만 @Public()
    { provide: APP_GUARD, useClass: AuthGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
