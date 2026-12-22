import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import {
  fixedKey,
  instKey,
  parseLedgerFile,
  txKey,
  usedLabels,
  withMissingLabels,
} from '@household-ledger/shared';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { FixedExpensesService } from '../fixed-expenses/fixed-expenses.service.js';
import { InstallmentsService } from '../installments/installments.service.js';
import { LabelsService } from '../labels/labels.service.js';
import { TransactionsService } from '../transactions/transactions.service.js';

/**
 * JSON 가져오기 (화면의 "가져오기"와 같은 형식, shared/ledgerFile.ts).
 * 로그인한 사용자 본인 계정에만 넣고, 이미 있는 항목은 건너뛴다.
 * 목록에 없는 카드·카테고리는 회색으로 사용자 목록에 덧붙인다 (화면과 같은 규칙).
 */
@Controller('import')
export class ImportController {
  constructor(
    private readonly transactions: TransactionsService,
    private readonly installments: InstallmentsService,
    private readonly fixedExpenses: FixedExpensesService,
    private readonly labels: LabelsService,
  ) {}

  @Post()
  async import(@CurrentUser() user: AuthUser, @Body() body: unknown) {
    const { data, errors } = parseLedgerFile(JSON.stringify(body ?? null));
    if (
      errors.length &&
      !data.transactions.length &&
      !data.installments.length &&
      !data.fixedExpenses.length
    ) {
      throw new BadRequestException({ message: '가져올 항목이 없어요.', errors });
    }

    const fresh = {
      transactions: [] as typeof data.transactions,
      installments: [] as typeof data.installments,
      fixedExpenses: [] as typeof data.fixedExpenses,
    };
    const [tx, inst, fixed] = await Promise.all([
      this.transactions.list(user.id),
      this.installments.list(user.id),
      this.fixedExpenses.list(user.id),
    ]);
    const have = new Set([...tx.map(txKey), ...inst.map(instKey), ...fixed.map(fixedKey)]);

    fresh.transactions = data.transactions.filter((t) => !have.has(txKey(t)));
    fresh.installments = data.installments.filter((t) => !have.has(instKey(t)));
    fresh.fixedExpenses = data.fixedExpenses.filter((t) => !have.has(fixedKey(t)));

    const { labels: nextLabels, added: addedLabels } = withMissingLabels(
      await this.labels.get(user.id),
      usedLabels(fresh),
    );
    if (addedLabels.cards.length || addedLabels.categories.length)
      await this.labels.save(user.id, nextLabels);

    const added = {
      transactions: await this.transactions.createMany(user.id, fresh.transactions),
      installments: await this.installments.createMany(user.id, fresh.installments),
      fixedExpenses: await this.fixedExpenses.createMany(user.id, fresh.fixedExpenses),
    };
    const total = data.transactions.length + data.installments.length + data.fixedExpenses.length;
    const addedTotal = added.transactions + added.installments + added.fixedExpenses;
    return { added, addedLabels, skipped: total - addedTotal, errors };
  }
}
