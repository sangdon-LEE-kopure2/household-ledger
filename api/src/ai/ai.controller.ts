import {
  Body,
  Controller,
  HttpCode,
  Inject,
  Injectable,
  NotFoundException,
  Post,
  UseGuards,
  type CanActivate,
} from '@nestjs/common';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { AiService } from './ai.service.js';
import { ReadScreenshotDto } from './read-screenshot.dto.js';

/** 보관 중인 기능. AI_ENABLED=true가 아니면 없는 경로처럼 404 */
@Injectable()
class AiEnabledGuard implements CanActivate {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(): boolean {
    if (!this.config.aiEnabled) throw new NotFoundException();
    return true;
  }
}

@UseGuards(AiEnabledGuard)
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
