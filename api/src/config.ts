/** 환경변수 읽기·검사. 배포 환경(Render 등)에서는 대시보드에 같은 이름으로 넣는다. */
export interface AppConfig {
  port: number;
  databaseUrl: string;
  /** 허용할 프론트 주소들 (쉼표로 구분된 CORS_ORIGIN) */
  corsOrigins: string[];
  /** dev: 로그인 대신 x-dev-user 헤더로 사용자 구분 (②단계 전용, 운영에서는 금지) */
  authMode: 'dev' | 'jwt';
  isProduction: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const missing = ['DATABASE_URL', 'CORS_ORIGIN'].filter((k) => !env[k]);
  if (missing.length) throw new Error(`환경변수가 없어요: ${missing.join(', ')} (.env.example 참고)`);

  const authMode = env.AUTH_MODE === 'dev' ? 'dev' : 'jwt';
  const isProduction = env.NODE_ENV === 'production';
  if (isProduction && authMode === 'dev') {
    throw new Error('운영 환경(NODE_ENV=production)에서는 AUTH_MODE=dev를 쓸 수 없어요.');
  }

  return {
    port: Number(env.PORT ?? 3000),
    databaseUrl: env.DATABASE_URL!,
    corsOrigins: env
      .CORS_ORIGIN!.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    authMode,
    isProduction,
  };
}

export const APP_CONFIG = Symbol('APP_CONFIG');
