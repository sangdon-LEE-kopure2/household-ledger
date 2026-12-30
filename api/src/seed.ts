/**
 * 데모 계정 시드. 포트폴리오에서 바로 눌러볼 수 있는 계정 1개에 샘플 데이터만 넣는다.
 * 실제 가계부 데이터는 절대 넣지 않는다 (shared/data/sampleData.ts의 가짜 데이터만 사용).
 *
 * 준비: api/.env에 DEMO_PASSWORD (필요하면 DEMO_EMAIL)
 * 실행: npm run build:api && npm run seed -w @household-ledger/api
 * 여러 번 돌려도 된다 (데모 계정 데이터만 지우고 다시 넣음). 자세한 규칙은 demo-seed.ts.
 */
import 'dotenv/config';
import { loadConfig } from './config.js';
import { seedDemo } from './demo-seed.js';
import { PrismaService } from './prisma/prisma.service.js';

// 서버와 달리 시드는 DEMO_EMAIL이 없으면 기본 이메일을 쓴다
const email = process.env.DEMO_EMAIL?.trim() || 'demo@example.com';
const { db } = new PrismaService(loadConfig({ ...process.env, DEMO_EMAIL: email }));
try {
  const n = await seedDemo(db, {
    email,
    password: process.env.DEMO_PASSWORD,
  });
  console.log(
    `데모 계정: 일시불 ${n.transactions}, 할부 ${n.installments}, 고정지출 ${n.fixedExpenses}건 (샘플)`,
  );
} finally {
  await db.$disconnect();
}
