/**
 * 데모 계정 시드. 포트폴리오에서 바로 눌러볼 수 있는 계정 1개에 샘플 데이터만 넣는다.
 * 실제 가계부 데이터는 절대 넣지 않는다 (shared/data/sampleData.ts의 가짜 데이터만 사용).
 *
 * 실행: npm run build && npm run seed -w @household-ledger/api
 * 여러 번 돌려도 된다 (데모 계정 데이터만 지우고 다시 넣음).
 */
import 'dotenv/config';
import { makeSampleData } from '@household-ledger/shared';
import { PrismaService } from './prisma/prisma.service.js';
import { loadConfig } from './config.js';
import { toDbDate } from './common/ledger-values.js';

export const DEMO_EMAIL = process.env.DEMO_EMAIL ?? 'demo@example.com';

async function main() {
  const { db } = new PrismaService(loadConfig());
  try {
    const demo = await db.user.upsert({
      where: { email: DEMO_EMAIL },
      update: { isDemo: true, name: '데모', periodStartDay: 1, payDay: 15 },
      create: { email: DEMO_EMAIL, name: '데모', isDemo: true, periodStartDay: 1, payDay: 15 },
    });
    const userId = demo.id;
    const sample = makeSampleData();

    await db.$transaction([
      db.transaction.deleteMany({ where: { userId } }),
      db.installment.deleteMany({ where: { userId } }),
      db.fixedExpense.deleteMany({ where: { userId } }),
      db.transaction.createMany({
        data: sample.transactions.map((t) => ({ ...t, date: toDbDate(t.date), userId })),
      }),
      db.installment.createMany({
        data: sample.installments.map((t) => ({ ...t, purchaseDate: toDbDate(t.purchaseDate), userId })),
      }),
      db.fixedExpense.createMany({ data: sample.fixedExpenses.map((t) => ({ ...t, userId })) }),
    ]);
    console.log(
      `데모 계정 ${DEMO_EMAIL}: 일시불 ${sample.transactions.length}, 할부 ${sample.installments.length}, 고정지출 ${sample.fixedExpenses.length}건 (샘플)`,
    );
  } finally {
    await db.$disconnect();
  }
}

await main();
