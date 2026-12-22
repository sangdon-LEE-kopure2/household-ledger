import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';

/** Render 헬스 체크용 */
@Controller('health')
export class HealthController {
  @Public()
  @Get()
  health() {
    return { ok: true };
  }
}
