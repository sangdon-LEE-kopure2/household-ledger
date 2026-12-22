import { Body, Controller, Get, Patch } from '@nestjs/common';
import { IsInt, IsOptional, Max, Min } from 'class-validator';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { UsersService } from './users.service.js';

class UpdateSettingsDto {
  @IsInt()
  @Min(1)
  @Max(28)
  startDay: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(28)
  payDay?: number;
}

@Controller('me')
export class MeController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.getMe(user.id);
  }

  /** 기간 설정 (시작일·결제일) */
  @Patch('settings')
  updateSettings(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto) {
    return this.users.updateSettings(user.id, dto.startDay, dto.payDay ?? null);
  }
}
