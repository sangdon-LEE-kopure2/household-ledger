import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { AMOUNT_MAX, IsLabelName, PERIOD_RE } from '../common/ledger-values.js';

export class CreateFixedExpenseDto {
  @IsInt()
  @Min(1)
  @Max(31)
  day: number;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place: string;

  @IsInt()
  @Min(0)
  @Max(AMOUNT_MAX)
  amount: number;

  @IsLabelName()
  method: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(600)
  @Matches(PERIOD_RE, { each: true, message: 'prepaidPeriods는 YYYY-MM 목록이어야 해요.' })
  prepaidPeriods?: string[];

  @Matches(PERIOD_RE, { message: 'startPeriod는 YYYY-MM 형식이어야 해요.' })
  startPeriod: string;
  /** 같은 날짜 안의 순서 (끌어서 바꾼 것) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number;
}

export class UpdateFixedExpenseDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(31)
  day?: number;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(AMOUNT_MAX)
  amount?: number;

  @IsOptional()
  @IsLabelName()
  method?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(600)
  @Matches(PERIOD_RE, { each: true, message: 'prepaidPeriods는 YYYY-MM 목록이어야 해요.' })
  prepaidPeriods?: string[];

  @IsOptional()
  @Matches(PERIOD_RE)
  startPeriod?: string;

  /** 해지: 마지막으로 나오는 기간. null이면 해지 취소 */
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Matches(PERIOD_RE)
  endPeriod?: string | null;

  /** 기간별 금액 { "2026-12": 150000 } — 통째로 바꾼다 */
  @IsOptional()
  @IsObject()
  amountByPeriod?: Record<string, number>;
  /** 같은 날짜 안의 순서 (끌어서 바꾼 것) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number;
}
