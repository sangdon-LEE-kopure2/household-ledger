import { BadRequestException, Injectable } from '@nestjs/common';
import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  fixedKey,
  instKey,
  parseLedgerFile,
  txKey,
  usedLabels,
  validateLabels,
  withMissingLabels,
} from '@household-ledger/shared';
import { isRealDate } from '../common/ledger-values.js';
import { UpdateFixedExpenseDto } from '../fixed-expenses/fixed-expense.dto.js';
import { checkAmounts, FixedExpensesService } from '../fixed-expenses/fixed-expenses.service.js';
import { CreateInstallmentDto } from '../installments/installment.dto.js';
import { InstallmentsService } from '../installments/installments.service.js';
import { LabelsService } from '../labels/labels.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateTransactionDto } from '../transactions/transaction.dto.js';
import { TransactionsService } from '../transactions/transactions.service.js';

/** 한 번에 가져올 수 있는 항목 수 (일시불+할부+고정지출) */
export const IMPORT_MAX_ITEMS = 5000;

/**
 * JSON 가져오기.
 * 1) 파일 형식 검사(shared, 화면과 같은 규칙) → 2) 한 건씩 저장할 때와 같은 DTO 검사(길이·금액 한도 등)
 * → 3) 중복 빼고 한 트랜잭션으로 저장. 도중에 실패하면 카드 목록까지 아무것도 바뀌지 않는다.
 * 형식이 틀린 항목은 빼고 errors에 이유를 적어 돌려준다.
 */
@Injectable()
export class ImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TransactionsService,
    private readonly installments: InstallmentsService,
    private readonly fixedExpenses: FixedExpensesService,
    private readonly labels: LabelsService,
  ) {}

  async import(userId: string, body: unknown) {
    const parsed = parseLedgerFile(JSON.stringify(body ?? null));
    const errors = [...parsed.errors];
    const data = {
      transactions: checkItems(
        '일시불',
        parsed.data.transactions,
        CreateTransactionDto,
        errors,
        (t) => t.date,
      ),
      installments: checkItems(
        '할부',
        parsed.data.installments,
        CreateInstallmentDto,
        errors,
        (t) => t.purchaseDate,
      ),
      // 가져오기에는 해지 기간·기간별 금액도 있어서 칸이 다 있는 수정용 DTO로 본다 (필수 칸은 parseLedgerFile이 확인)
      fixedExpenses: checkItems('고정지출', parsed.data.fixedExpenses, UpdateFixedExpenseDto, errors),
    };
    data.fixedExpenses.forEach((t) => checkAmounts(t.amountByPeriod));

    const total = data.transactions.length + data.installments.length + data.fixedExpenses.length;
    if (errors.length && !total) throw new BadRequestException({ message: '가져올 항목이 없어요.', errors });
    if (total > IMPORT_MAX_ITEMS)
      throw new BadRequestException(
        `한 번에 ${IMPORT_MAX_ITEMS}건까지 가져올 수 있어요. 파일을 나눠 주세요.`,
      );

    return this.prisma.db.$transaction(
      async (db) => {
        // 같은 사용자의 가져오기가 겹치면 하나씩 처리한다 (동시에 두 번 눌러도 중복이 안 생기게)
        await db.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;

        const have = new Set([
          ...(await this.transactions.list(userId, {}, db)).map(txKey),
          ...(await this.installments.list(userId, db)).map(instKey),
          ...(await this.fixedExpenses.list(userId, db)).map(fixedKey),
        ]);
        const fresh = {
          transactions: data.transactions.filter((t) => !have.has(txKey(t))),
          installments: data.installments.filter((t) => !have.has(instKey(t))),
          fixedExpenses: data.fixedExpenses.filter((t) => !have.has(fixedKey(t))),
        };

        const { labels, added: addedLabels } = withMissingLabels(
          await this.labels.get(userId, db),
          usedLabels(fresh),
        );
        if (addedLabels.cards.length || addedLabels.categories.length) {
          const problem = validateLabels(labels);
          if (problem) throw new BadRequestException(problem);
          await this.labels.save(userId, labels, db);
        }

        const added = {
          transactions: await this.transactions.createMany(userId, fresh.transactions, db),
          installments: await this.installments.createMany(userId, fresh.installments, db),
          fixedExpenses: await this.fixedExpenses.createMany(userId, fresh.fixedExpenses, db),
        };
        const addedTotal = added.transactions + added.installments + added.fixedExpenses;
        return { added, addedLabels, skipped: total - addedTotal, errors };
      },
      { maxWait: 10_000, timeout: 30_000 },
    );
  }
}

/** DTO 규칙에 맞는 항목만 남기고, 틀린 항목은 어느 칸이 문제인지 errors에 적는다 */
function checkItems<T extends { place: string }>(
  what: string,
  items: T[],
  dto: ClassConstructor<object>,
  errors: string[],
  dateOf?: (item: T) => string,
): T[] {
  return items.filter((item) => {
    const bad = validateSync(plainToInstance(dto, item)).map((e) => e.property);
    if (dateOf && !isRealDate(dateOf(item))) bad.push('없는 날짜');
    if (bad.length) errors.push(`${what} "${item.place.slice(0, 30)}": 값 오류 (${bad.join(', ')})`);
    return !bad.length;
  });
}
