import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { FixedExpense, NewFixedExpense } from '@household-ledger/shared';
import { AMOUNT_MAX, PERIOD_RE } from '../common/ledger-values.js';
import { LabelsService } from '../labels/labels.service.js';
import { PrismaService, type DbClient } from '../prisma/prisma.service.js';
import type { CreateFixedExpenseDto, UpdateFixedExpenseDto } from './fixed-expense.dto.js';

type Row = {
  id: string;
  day: number;
  place: string;
  amount: number;
  method: string;
  content: string;
  prepaidPeriods: string[];
  startPeriod: string;
  endPeriod: string | null;
  amountByPeriod: unknown;
  order: number | null;
};

const toFixed = (r: Row): FixedExpense => {
  const amounts = (r.amountByPeriod ?? {}) as Record<string, number>;
  return {
    id: r.id,
    day: r.day,
    place: r.place,
    amount: r.amount,
    method: r.method,
    content: r.content,
    ...(r.prepaidPeriods?.length ? { prepaidPeriods: r.prepaidPeriods } : {}),
    startPeriod: r.startPeriod,
    ...(r.endPeriod ? { endPeriod: r.endPeriod } : {}),
    ...(r.order != null ? { order: r.order } : {}),
    ...(Object.keys(amounts).length ? { amountByPeriod: amounts } : {}),
  } as FixedExpense;
};

export function checkAmounts(amounts: Record<string, unknown> | undefined) {
  if (!amounts) return;
  for (const [k, v] of Object.entries(amounts)) {
    if (!PERIOD_RE.test(k) || !Number.isInteger(v) || (v as number) < 0 || (v as number) > AMOUNT_MAX) {
      throw new BadRequestException('amountByPeriod는 { "YYYY-MM": 0 이상의 정수 } 형식이어야 해요.');
    }
  }
}

/** 고정지출. 모든 쿼리에 userId 조건 (user-scope 검사로 강제) */
@Injectable()
export class FixedExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly labels: LabelsService,
  ) {}

  async list(userId: string, db: DbClient = this.prisma.db): Promise<FixedExpense[]> {
    const rows = await db.fixedExpense.findMany({
      where: { userId },
      orderBy: [{ day: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toFixed);
  }

  async create(userId: string, dto: CreateFixedExpenseDto): Promise<FixedExpense> {
    await this.labels.assertKnown(userId, { method: dto.method });
    const row = await this.prisma.db.fixedExpense.create({ data: { ...dto, userId } });
    return toFixed(row);
  }

  async createMany(userId: string, items: NewFixedExpense[], db: DbClient = this.prisma.db): Promise<number> {
    if (!items.length) return 0;
    items.forEach((t) => checkAmounts(t.amountByPeriod));
    const res = await db.fixedExpense.createMany({
      data: items.map((t) => ({
        ...t,
        amountByPeriod: t.amountByPeriod ?? {},
        endPeriod: t.endPeriod ?? null,
        userId,
      })),
    });
    return res.count;
  }

  async update(userId: string, id: string, dto: UpdateFixedExpenseDto): Promise<FixedExpense> {
    await this.labels.assertKnown(userId, { method: dto.method });
    checkAmounts(dto.amountByPeriod);
    const { count } = await this.prisma.db.fixedExpense.updateMany({ where: { id, userId }, data: dto });
    if (count === 0) throw new NotFoundException('고정지출을 찾을 수 없어요.');
    const row = await this.prisma.db.fixedExpense.findFirst({ where: { id, userId } });
    return toFixed(row!);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.db.fixedExpense.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('고정지출을 찾을 수 없어요.');
  }
}
