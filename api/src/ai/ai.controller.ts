import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { AiService } from './ai.service.js';
import { ReadScreenshotDto } from './read-screenshot.dto.js';

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  /** 결제 내역 캡처 → 미리보기 줄 목록 (저장하지 않음) */
  @Post('read-screenshot')
  @HttpCode(200)
  read(@CurrentUser() user: AuthUser, @Body() dto: ReadScreenshotDto) {
    return this.ai.readScreenshot(user.id, dto);
  }
}
