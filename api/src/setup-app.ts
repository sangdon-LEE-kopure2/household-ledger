import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from './config.js';

/** main.ts와 e2e 테스트가 같이 쓰는 앱 설정 (CORS, 입력값 검증) */
export function setupApp(app: INestApplication): void {
  const config = app.get<AppConfig>(APP_CONFIG);
  app.enableCors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', ...(config.authMode === 'dev' ? ['x-dev-user'] : [])],
  });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
