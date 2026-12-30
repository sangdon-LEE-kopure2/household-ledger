/**
 * 데모 계정 만들기 (seed.ts와 e2e 테스트가 같이 쓴다).
 * 여러 번 실행해도 결과가 같다: 계정은 이메일로 찾아 다시 쓰고, 내역은 지우고 샘플로 새로 넣는다.
 * 전부 한 트랜잭션이라 도중에 실패하면 예전 상태 그대로 남는다.
 */
import { makeSampleData } from '@household-ledger/shared';
import { normalizeEmail, PASSWORD_MAX, PASSWORD_MIN } from './auth/auth.dto.js';
import { hashPassword } from './auth/password.service.js';
import { toDbDate } from './common/ledger-values.js';
import { Prisma } from './generated/prisma/client.js';
import type { Db } from './prisma/prisma.service.js';

export async function seedDemo(db: Db, options: { email: string; password: string | undefined }) {
  const email = normalizeEmail(options.email);
  const { password } = options;
  if (!password || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX)
    throw new Error(`DEMO_PASSWORD를 ${PASSWORD_MIN}~${PASSWORD_MAX}자로 넣어 주세요 (.env.example 참고).`);

  const passwordHash = await hashPassword(password);
  const sample = makeSampleData();

  await db.$transaction(async (tx) => {
    // 실수로 DEMO_EMAIL에 실제 계정을 적어도 그 데이터를 지우지 않는다
    const existing = await tx.user.findUnique({ where: { email }, select: { isDemo: true } });
    if (existing && !existing.isDemo)
      throw new Error('DEMO_EMAIL이 데모가 아닌 계정이에요. 아무것도 바꾸지 않았어요.');

    const settings = {
      name: '데모',
      isDemo: true,
      passwordHash,
      periodStartDay: 1,
      payDay: 15,
      // 카드·카테고리도 기본 목록으로 되돌린다
      cards: Prisma.DbNull,
      categories: Prisma.DbNull,
    };
    const { id: userId } = await tx.user.upsert({
      where: { email },
      update: settings,
      create: { email, ...settings },
      select: { id: true },
    });

    await tx.transaction.deleteMany({ where: { userId } });
    await tx.installment.deleteMany({ where: { userId } });
    await tx.fixedExpense.deleteMany({ where: { userId } });
    await tx.transaction.createMany({
      data: sample.transactions.map((t) => ({ ...t, date: toDbDate(t.date), userId })),
    });
    await tx.installment.createMany({
      data: sample.installments.map((t) => ({ ...t, purchaseDate: toDbDate(t.purchaseDate), userId })),
    });
    await tx.fixedExpense.createMany({ data: sample.fixedExpenses.map((t) => ({ ...t, userId })) });
  });

  return {
    transactions: sample.transactions.length,
    installments: sample.installments.length,
    fixedExpenses: sample.fixedExpenses.length,
  };
}
