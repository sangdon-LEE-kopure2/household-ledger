import { Injectable, NotFoundException } from '@nestjs/common';
import type { Installment, NewInstallment } from '@household-ledger/shared';
import { fromDbDate, toDbDate } from '../common/ledger-values.js';
import { LabelsService } from '../labels/labels.service.js';
import { PrismaService, type DbClient } from '../prisma/prisma.service.js';
import type { CreateInstallmentDto, UpdateInstallmentDto } from './installment.dto.js';

type Row = Omit<Installment, 'purchaseDate'> & { purchaseDate: Date };

const toInstallment = ({ purchaseDate, ...r }: Row & Record<string, unknown>): Installment =>
  ({
    id: r.id,
    purchaseDate: fromDbDate(purchaseDate),
    place: r.place,
    monthlyAmount: r.monthlyAmount,
    months: r.months,
    card: r.card,
    category: r.category,
    content: r.content,
    ...((r.prepaidPeriods as string[] | undefined)?.length ? { prepaidPeriods: r.prepaidPeriods } : {}),
    ...(r.order != null ? { order: r.order } : {}),
  }) as Installment;

/** 할부. 모든 쿼리에 userId 조건 (user-scope 검사로 강제) */
@Injectable()
export class InstallmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly labels: LabelsService,
  ) {}

  async list(userId: string, db: DbClient = this.prisma.db): Promise<Installment[]> {
    const rows = await db.installment.findMany({
      where: { userId },
      orderBy: [{ purchaseDate: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((r) => toInstallment(r as Row));
  }

  async create(userId: string, dto: CreateInstallmentDto): Promise<Installment> {
    await this.labels.assertKnown(userId, { card: dto.card, category: dto.category });
    const row = await this.prisma.db.installment.create({
      data: { ...dto, purchaseDate: toDbDate(dto.purchaseDate), userId },
    });
    return toInstallment(row as Row);
  }

  async createMany(userId: string, items: NewInstallment[], db: DbClient = this.prisma.db): Promise<number> {
    if (!items.length) return 0;
    const res = await db.installment.createMany({
      data: items.map((t) => ({ ...t, purchaseDate: toDbDate(t.purchaseDate), userId })),
    });
    return res.count;
  }

  async update(userId: string, id: string, dto: UpdateInstallmentDto): Promise<Installment> {
    await this.labels.assertKnown(userId, { card: dto.card, category: dto.category });
    const { count } = await this.prisma.db.installment.updateMany({
      where: { id, userId },
      data: { ...dto, purchaseDate: dto.purchaseDate ? toDbDate(dto.purchaseDate) : undefined },
    });
    if (count === 0) throw new NotFoundException('할부를 찾을 수 없어요.');
    const row = await this.prisma.db.installment.findFirst({ where: { id, userId } });
    return toInstallment(row as Row);
  }

  async remove(userId: string, id: string): Promise<void> {
    const { count } = await this.prisma.db.installment.deleteMany({ where: { id, userId } });
    if (count === 0) throw new NotFoundException('할부를 찾을 수 없어요.');
  }
}
