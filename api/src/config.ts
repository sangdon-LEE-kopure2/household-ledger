import { normalizeEmail } from './auth/auth.dto.js';

/** 환경변수 읽기·검사. 배포 환경(Render 등)에서는 대시보드에 같은 이름으로 넣는다. */
export interface AppConfig {
  port: number;
  databaseUrl: string;
  /** 허용할 프론트 주소들 (쉼표로 구분된 CORS_ORIGIN) */
  corsOrigins: string[];
  /** 로그인 토큰 서명 키. 기본값은 없다 */
  jwtSecret: string;
  /** 로그인 유지 시간 (예: 7d, 12h) */
  jwtExpiresIn: JwtDuration;
  /** 데모 계정 이메일 (소문자로 맞춘 값). 이 이메일의 계정은 읽기 전용이다 (auth/demo-policy.ts) */
  demoEmail: string;
  /** 앞단 프록시 수. 횟수 제한이 진짜 사용자 IP를 보게 한다 (로컬 0) */
  trustProxyHops: number;
  /** 캡처 읽기(AI) 경로를 열지. 보관 중이라 기본은 꺼짐 */
  aiEnabled: boolean;
  /** 캡처 읽기(AI)용. 없으면 그 기능만 꺼진다. 브라우저로 절대 보내지 않는다 */
  anthropicApiKey: string | null;
  /** 사용자 한 명이 하루에 캡처 읽기를 쓸 수 있는 횟수 */
  aiDailyLimit: number;
}

export type JwtDuration = `${number}${'s' | 'm' | 'h' | 'd'}`;
export const JWT_SECRET_MIN = 32;

/** 잘못된 설정이면 서버를 띄우지 않는다. 오류에는 변수 이름만 쓰고 값은 쓰지 않는다 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  // DEMO_EMAIL이 빠진 채 뜨면 데모 계정에 쓰기가 조용히 열리므로 필수로 둔다
  const missing = ['DATABASE_URL', 'CORS_ORIGIN', 'JWT_SECRET', 'DEMO_EMAIL'].filter((k) => !env[k]?.trim());
  if (missing.length) throw new Error(`환경변수가 없어요: ${missing.join(', ')} (.env.example 참고)`);

  const jwtSecret = env.JWT_SECRET!.trim();
  if (jwtSecret.length < JWT_SECRET_MIN)
    throw new Error(`JWT_SECRET이 너무 짧아요. ${JWT_SECRET_MIN}자 이상의 임의 문자열을 넣어 주세요.`);

  // 단위 없는 숫자는 라이브러리가 밀리초로 읽어서 헷갈리므로 받지 않는다
  const jwtExpiresIn = env.JWT_EXPIRES_IN?.trim() || '7d';
  if (!/^[1-9]\d*[smhd]$/.test(jwtExpiresIn))
    throw new Error('JWT_EXPIRES_IN은 7d, 12h, 30m처럼 숫자와 단위(s·m·h·d)로 넣어 주세요.');

  const trustProxyHops = Number(env.TRUST_PROXY_HOPS?.trim() || 0);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0)
    throw new Error('TRUST_PROXY_HOPS는 0 이상의 정수로 넣어 주세요.');

  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL!,
    corsOrigins: env
      .CORS_ORIGIN!.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    jwtSecret,
    jwtExpiresIn: jwtExpiresIn as JwtDuration,
    demoEmail: normalizeEmail(env.DEMO_EMAIL!),
    trustProxyHops,
    aiEnabled: env.AI_ENABLED?.trim() === 'true',
    anthropicApiKey: env.ANTHROPIC_API_KEY?.trim() || null,
    aiDailyLimit: Math.max(0, Number(env.AI_DAILY_LIMIT ?? 5) || 0),
  };
}

export const APP_CONFIG = Symbol('APP_CONFIG');
