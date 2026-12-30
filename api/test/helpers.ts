// e2e 공통 도구: 테스트 앱 만들기, 가입해서 실제 JWT 받기
import type { INestApplication } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import { AuthService } from '../src/auth/auth.service.js';
import { APP_CONFIG, loadConfig, type AppConfig } from '../src/config.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

export type AuthHeader = { Authorization: string };
export const PASSWORD = 'test-password-1';
export const bearer = (token: string): AuthHeader => ({ Authorization: `Bearer ${token}` });

/** 빈 테스트 DB로 시작하는 앱 */
export async function createTestApp(
  override: Partial<AppConfig> = {},
  customize: (b: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
): Promise<INestApplication> {
  // 안전장치: 테스트는 users 테이블을 비운다. DB 이름에 test가 없으면 실행하지 않는다.
  if (!/test/i.test(new URL(process.env.DATABASE_URL ?? 'x://x/x').pathname)) {
    throw new Error('e2e는 이름에 "test"가 들어간 테스트 전용 DB에서만 돌려요 (.env.test 확인).');
  }
  const mod = await customize(
    Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(APP_CONFIG)
      .useValue({ ...loadConfig(), ...override }),
  ).compile();
  const app = mod.createNestApplication();
  setupApp(app);
  await app.init();
  await app.get(PrismaService).db.$executeRawUnsafe('TRUNCATE TABLE users CASCADE');
  return app;
}

/** 가입하고 받은 JWT 헤더. HTTP 횟수 제한에 걸리지 않게 서비스를 직접 부른다 (토큰은 진짜와 같음) */
export async function signupAs(app: INestApplication, email: string): Promise<AuthHeader> {
  return bearer((await app.get(AuthService).signup({ email, password: PASSWORD })).accessToken);
}
