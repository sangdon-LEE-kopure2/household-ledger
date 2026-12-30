import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { LabelSettings } from '@household-ledger/shared';
import { LabelsService } from '../labels/labels.service.js';
import type { AuthUser } from '../auth/current-user.decorator.js';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface MeDto {
  id: string;
  email: string;
  name: string;
  /** 데모 계정(읽기 전용)인지. 화면이 입력 버튼을 끄고 안내를 띄우는 데 쓴다 */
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
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  /** 데모 계정 판별은 DEMO_EMAIL 기준 한 곳. DB의 is_demo는 시드가 실제 계정을 덮어쓰지 않게 하는 표시일 뿐이다 */
  private isDemo(email: string): boolean {
    return email === this.config.demoEmail;
  }

  /** 새 사용자 id. 이미 있는 이메일이면 null (동시에 가입해도 DB의 unique 조건이 막는다) */
  async create(data: { email: string; name: string; passwordHash: string }): Promise<string | null> {
    try {
      return (await this.prisma.db.user.create({ data, select: { id: true } })).id;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') return null;
      throw e;
    }
  }

  /** 로그인 확인용. 해시는 AuthService 밖으로 내보내지 않는다 */
  async findCredentials(email: string) {
    return this.prisma.db.user.findUnique({
      where: { email },
      select: { id: true, passwordHash: true },
    });
  }

  /** 토큰의 사용자가 지금도 있는지 확인 */
  async findAuthUser(id: string): Promise<AuthUser | null> {
    const user = await this.prisma.db.user.findUnique({
      where: { id },
      select: { id: true, email: true },
    });
    return user && { ...user, isDemo: this.isDemo(user.email) };
  }

  async getMe(userId: string): Promise<MeDto> {
    const u = await this.prisma.db.user.findUnique({ where: { id: userId } });
    if (!u) throw new NotFoundException('사용자를 찾을 수 없어요.');
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      isDemo: this.isDemo(u.email),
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
