import { ValidationPipe, type INestApplication } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { json } from 'express';
import { APP_CONFIG, type AppConfig } from './config.js';

/** 요청 본문 크기 한도. 큰 본문이 필요한 경로만 따로 늘린다 */
export const BODY_LIMIT = '100kb';
export const IMPORT_BODY_LIMIT = '2mb';
const AI_BODY_LIMIT = '35mb';

/** main.ts와 e2e 테스트가 같이 쓰는 앱 설정 (CORS, 본문 크기, 입력값 검증) */
export function setupApp(app: INestApplication): void {
  const config = app.get<AppConfig>(APP_CONFIG);
  const express = app as NestExpressApplication;
  express.set('trust proxy', config.trustProxyHops);
  app.enableCors({
    origin: config.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  // 먼저 읽은 쪽이 본문을 처리하므로, 한도가 큰 경로를 기본 한도보다 앞에 둔다
  app.use('/import', json({ limit: IMPORT_BODY_LIMIT }));
  // 캡처 읽기는 이미지(base64)를 JSON으로 받는다. 꺼져 있으면 큰 본문도 받지 않는다
  if (config.aiEnabled) app.use('/ai/read-screenshot', json({ limit: AI_BODY_LIMIT }));
  express.useBodyParser('json', { limit: BODY_LIMIT });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
}
