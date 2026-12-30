import { HttpException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { toDateString, toScreenshotRows } from '@household-ledger/shared';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { LabelsService } from '../labels/labels.service.js';
import type { ReadScreenshotDto } from './read-screenshot.dto.js';
import { ReaderError, SCREENSHOT_READER, type ScreenshotReader } from './screenshot-reader.js';

/**
 * 캡처 읽기. 결과는 저장하지 않고 미리보기용으로만 돌려준다 (저장은 사용자가 확인한 뒤 화면에서).
 * 비용 때문에 사용자마다 하루 사용 횟수를 제한한다 (AI_DAILY_LIMIT).
 */
@Injectable()
export class AiService {
  private readonly used = new Map<string, { day: string; count: number }>();

  constructor(
    @Inject(SCREENSHOT_READER) private readonly reader: ScreenshotReader | null,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly labels: LabelsService,
  ) {}

  async readScreenshot(userId: string, dto: ReadScreenshotDto) {
    if (!this.reader) {
      throw new ServiceUnavailableException(
        'AI 기능이 꺼져 있어요. api/.env에 ANTHROPIC_API_KEY를 넣어 주세요.',
      );
    }
    this.countUse(userId);
    const labels =
      this.config.authMode === 'dev' && dto.cards && dto.categories
        ? { cards: dto.cards, categories: dto.categories }
        : await this.savedLabels(userId);
    const today = dto.today ?? toDateString(new Date());
    try {
      const raw = await this.reader.read(dto.images, labels, today);
      return toScreenshotRows(raw, labels, today);
    } catch (e) {
      if (e instanceof ReaderError) throw new HttpException(e.message, e.status);
      throw e;
    }
  }

  private async savedLabels(userId: string) {
    const s = await this.labels.get(userId);
    return { cards: s.cards.map((c) => c.name), categories: s.categories.map((c) => c.name) };
  }

  private countUse(userId: string) {
    const day = toDateString(new Date());
    const u = this.used.get(userId);
    const count = u?.day === day ? u.count : 0;
    if (count >= this.config.aiDailyLimit) {
      throw new HttpException(
        `오늘은 캡처 읽기를 ${this.config.aiDailyLimit}번 다 썼어요. 내일 다시 써 주세요.`,
        429,
      );
    }
    this.used.set(userId, { day, count: count + 1 });
  }
}
