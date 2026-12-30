import { Injectable, NotFoundException } from '@nestjs/common';
import type { NewTransaction, Transaction } from '@household-ledger/shared';
import { fromDbDate, toDbDate } from '../common/ledger-values.js';
import { LabelsService } from '../labels/labels.service.js';
import { PrismaService, type DbClient } from '../prisma/prisma.service.js';
import type { CreateTransactionDto, UpdateTransactionDto } from './transaction.dto.js';

type Row = {
  id: string;
  date: Date;
  place: string;
  amount: number;
  card: string;
  category: string;
  content: string;
  prepaid: boolean;
  order: number | null;
};

const toTransaction = (r: Row): Transaction =>
  ({
    id: r.id,
    date: fromDbDate(r.date),
    place: r.place,
    amount: r.amount,
    card: r.card,
    category: r.category,
    content: r.content,
    ...(r.prepaid ? { prepaid: true } : {}),
    ...(r.order != null ? { order: r.order } : {}),
  }) as Transaction;

/**
 * 일시불. 모든 메서드는 userId를 첫 인자로 받고, 모든 쿼리에 userId 조건을 붙인다.
 * (빠뜨리면 PrismaService의 user-scope 검사가 막는다)
 */
@Injectable()
export class TransactionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly labels: LabelsService,
  ) {}

  async list(
    userId: string,
    range: { from?: string; to?: string } = {},
    db: DbClient = this.prisma.db,
  ): Promise<Transaction[]> {
    const rows = await db.transaction.findMany({
      where: {
        userId,
        date: {
          gte: range.from ? toDbDate(range.from) : undefined,
          lte: range.to ? toDbDate(range.to) : undefined,
        },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map(toTransaction);
  }

  async create(userId: string, dto: CreateTransactionDto): Promise<Transaction> {
    await this.labels.assertKnown(userId, { card: dto.card, category: dto.category });
    const row = await this.prisma.db.transaction.create({
      data: { ...dto, date: toDbDate(dto.date), userId },
    });
    return toTransaction(row);
  }

  async createMany(userId: string, items: NewTransaction[], db: DbClient = this.prisma.db): Promise<number> {
    if (!items.length) return 0;
    const res = await db.transaction.createMany({
      data: items.map((t) => ({ ...t, date: toDbDate(t.date), userId })),
    });
    return res.count;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto): Promise<Transaction> {
    await this.labels.assertKnown(userId, { card: dto.card, category: dto.category });
    const { count } = await this.prisma.db.transaction.updateMany({
      where: { id, userId },
      data: { ...dto, date: dto.date ? toDbDate(dto.date) : undefined },
    });
    if (count === 0) throw new NotFoundException('내역을 찾을 수 없어요.');
    const row = await this.prisma.db.transaction.findFirst({ where: { id, userId } });
    return toTransaction(row!);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.db.transaction.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('내역을 찾을 수 없어요.');
  }
}
