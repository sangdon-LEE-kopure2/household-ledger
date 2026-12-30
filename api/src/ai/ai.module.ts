import { Module } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';
import { AnthropicScreenshotReader, SCREENSHOT_READER } from './screenshot-reader.js';

@Module({
  controllers: [AiController],
  providers: [
    AiService,
    {
      provide: SCREENSHOT_READER,
      inject: [APP_CONFIG],
      // 키가 없으면 AI 기능만 꺼진다 (나머지 API는 그대로 동작)
      useFactory: (config: AppConfig) =>
        config.anthropicApiKey ? new AnthropicScreenshotReader(config.anthropicApiKey) : null,
    },
  ],
})
export class AiModule {}
