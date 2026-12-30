import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  defaultLabels,
  removedLabels,
  TRANSFER,
  validateLabels,
  validateRenames,
  type LabelOption,
  type LabelRenames,
  type LabelSettings,
} from '@household-ledger/shared';
import { PrismaService, type DbClient } from '../prisma/prisma.service.js';

const asList = (v: unknown): LabelOption[] | null => (Array.isArray(v) ? (v as LabelOption[]) : null);

/**
 * 사용자별 카드·카테고리 목록.
 * 내역을 만들거나 고칠 때 이 목록에 있는 이름만 쓰게 하고(assertKnown),
 * 이름을 바꾸면 그 사용자의 내역도 같이 바꾼다(update).
 */
@Injectable()
export class LabelsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string, db: DbClient = this.prisma.db): Promise<LabelSettings> {
    const u = await db.user.findUnique({
      where: { id: userId },
      select: { cards: true, categories: true },
    });
    if (!u) throw new NotFoundException('사용자를 찾을 수 없어요.');
    const d = defaultLabels();
    return { cards: asList(u.cards) ?? d.cards, categories: asList(u.categories) ?? d.categories };
  }

  /** 목록에 없는 카드·카테고리·결제수단이면 400 */
  async assertKnown(userId: string, used: { card?: string; category?: string; method?: string }) {
    const labels = await this.get(userId);
    const has = (list: LabelOption[], n: string) => list.some((o) => o.name === n);
    if (used.card !== undefined && !has(labels.cards, used.card))
      throw new BadRequestException(`등록되지 않은 카드예요: "${used.card}"`);
    if (used.category !== undefined && !has(labels.categories, used.category))
      throw new BadRequestException(`등록되지 않은 카테고리예요: "${used.category}"`);
    if (used.method !== undefined && used.method !== TRANSFER && !has(labels.cards, used.method))
      throw new BadRequestException(`등록되지 않은 결제수단이에요: "${used.method}"`);
  }

  /** 목록 저장. 쓰는 중인 이름을 지우면 409, 이름 바꾸기는 내역까지 한 트랜잭션으로 */
  async update(userId: string, next: LabelSettings, renames: LabelRenames = {}): Promise<LabelSettings> {
    const problem = validateLabels(next);
    if (problem) throw new BadRequestException(problem);
    const before = await this.get(userId);
    const renameProblem = validateRenames(before, next, renames);
    if (renameProblem) throw new BadRequestException(renameProblem);

    const removed = removedLabels(before, next, renames);
    const db = this.prisma.db;
    const inUse: string[] = [];
    for (const name of removed.cards) {
      const n =
        (await db.transaction.count({ where: { userId, card: name } })) +
        (await db.installment.count({ where: { userId, card: name } })) +
        (await db.fixedExpense.count({ where: { userId, method: name } }));
      if (n) inUse.push(`카드 "${name}" ${n}건`);
    }
    for (const name of removed.categories) {
      const n =
        (await db.transaction.count({ where: { userId, category: name } })) +
        (await db.installment.count({ where: { userId, category: name } }));
      if (n) inUse.push(`카테고리 "${name}" ${n}건`);
    }
    if (inUse.length) throw new ConflictException(`쓰는 중이라 지울 수 없어요: ${inUse.join(', ')}`);

    // 이름 바꾸기는 임시 이름을 거쳐 두 번에 나눠 한다 (A↔B처럼 서로 바꿔도 섞이지 않게)
    const cardPairs = Object.entries(renames.cards ?? {});
    const catPairs = Object.entries(renames.categories ?? {});
    // 임시 이름은 이름 최대 길이보다 길게 만들어 실제 이름과 겹치지 않게 한다
    const nonce = randomUUID();
    const tmp = (i: number) => `__renaming-${i}-${nonce}`;
    const renameCard = (from: string, to: string) => [
      db.transaction.updateMany({ where: { userId, card: from }, data: { card: to } }),
      db.installment.updateMany({ where: { userId, card: from }, data: { card: to } }),
      db.fixedExpense.updateMany({ where: { userId, method: from }, data: { method: to } }),
    ];
    const renameCategory = (from: string, to: string) => [
      db.transaction.updateMany({ where: { userId, category: from }, data: { category: to } }),
      db.installment.updateMany({ where: { userId, category: from }, data: { category: to } }),
    ];

    await db.$transaction([
      ...cardPairs.flatMap(([from], i) => renameCard(from, tmp(i))),
      ...cardPairs.flatMap(([, to], i) => renameCard(tmp(i), to)),
      ...catPairs.flatMap(([from], i) => renameCategory(from, tmp(i))),
      ...catPairs.flatMap(([, to], i) => renameCategory(tmp(i), to)),
      db.user.update({
        where: { id: userId },
        data: { cards: next.cards.map(pick), categories: next.categories.map(pick) },
      }),
    ]);
    return this.get(userId);
  }

  /** 가져오기 등으로 새 이름이 생기면 목록 끝에 덧붙인다 */
  async save(userId: string, labels: LabelSettings, db: DbClient = this.prisma.db) {
    await db.user.update({
      where: { id: userId },
      data: { cards: labels.cards.map(pick), categories: labels.categories.map(pick) },
    });
  }
}

const pick = (o: LabelOption) => ({
  name: o.name,
  color: o.color,
  ...(o.startDay ? { startDay: o.startDay } : {}),
});
