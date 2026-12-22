import { Injectable, NotFoundException } from '@nestjs/common';
import type { LabelSettings } from '@household-ledger/shared';
import { LabelsService } from '../labels/labels.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface MeDto {
  id: string;
  email: string;
  name: string;
  isDemo: boolean;
  period: { startDay: number; payDay?: number };
  /** 카드·카테고리 목록 (순서 = 입력 번호) */
  labels: LabelSettings;
}

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly labels: LabelsService,
  ) {}

  /** ②단계 개발용: 이메일로 찾고 없으면 만든다 */
  async findOrCreateDevUser(email: string) {
    return this.prisma.db.user.upsert({
      where: { email },
      update: {},
      create: { email, name: email.split('@')[0] },
    });
  }

  async getMe(userId: string): Promise<MeDto> {
    const u = await this.prisma.db.user.findUnique({ where: { id: userId } });
    if (!u) throw new NotFoundException('사용자를 찾을 수 없어요.');
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      isDemo: u.isDemo,
      period: { startDay: u.periodStartDay, ...(u.payDay ? { payDay: u.payDay } : {}) },
      labels: await this.labels.get(userId),
    };
  }

  async updateSettings(userId: string, startDay: number, payDay: number | null): Promise<MeDto> {
    await this.prisma.db.user.update({
      where: { id: userId },
      data: { periodStartDay: startDay, payDay },
    });
    return this.getMe(userId);
  }
}
