import { Body, Controller, Get, Patch, Put } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsHexColor,
  IsInt,
  IsObject,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { LABEL_COUNT_MAX } from '@household-ledger/shared';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator.js';
import { IsLabelName } from '../common/ledger-values.js';
import { LabelsService } from '../labels/labels.service.js';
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

class LabelOptionDto {
  @IsLabelName()
  name: string;

  @IsHexColor()
  color: string;

  /** 카드만: 이용기간 시작일 (1~28). 없으면 기본 시작일 */
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(28)
  startDay?: number;
}

class RenamesDto {
  /** { 옛 이름: 새 이름 } */
  @IsOptional()
  @IsObject()
  cards?: Record<string, string>;

  @IsOptional()
  @IsObject()
  categories?: Record<string, string>;
}

class UpdateLabelsDto {
  @ValidateNested({ each: true })
  @Type(() => LabelOptionDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(LABEL_COUNT_MAX)
  cards: LabelOptionDto[];

  @ValidateNested({ each: true })
  @Type(() => LabelOptionDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(LABEL_COUNT_MAX)
  categories: LabelOptionDto[];

  /** 이름을 바꾼 항목. 이미 입력한 내역의 이름도 같이 바뀐다 */
  @IsOptional()
  @ValidateNested()
  @Type(() => RenamesDto)
  renames?: RenamesDto;
}

@Controller('me')
export class MeController {
  constructor(
    private readonly users: UsersService,
    private readonly labels: LabelsService,
  ) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.getMe(user.id);
  }

  /** 기간 설정 (시작일·결제일) */
  @Patch('settings')
  updateSettings(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto) {
    return this.users.updateSettings(user.id, dto.startDay, dto.payDay ?? null);
  }

  /** 카드·카테고리 목록을 통째로 저장 (순서·색·이름 바꾸기). 쓰는 중인 항목을 빼면 409 */
  @Put('labels')
  updateLabels(@CurrentUser() user: AuthUser, @Body() dto: UpdateLabelsDto) {
    return this.labels.update(
      user.id,
      { cards: dto.cards, categories: dto.categories },
      { cards: dto.renames?.cards, categories: dto.renames?.categories },
    );
  }
}
