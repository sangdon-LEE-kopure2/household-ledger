import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { AMOUNT_MAX, IsLabelName, DATE_RE, PERIOD_RE } from '../common/ledger-values.js';

export class CreateInstallmentDto {
  @Matches(DATE_RE, { message: 'purchaseDate는 YYYY-MM-DD 형식이어야 해요.' })
  purchaseDate: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place: string;

  @IsInt()
  @Min(1)
  @Max(AMOUNT_MAX)
  monthlyAmount: number;

  @IsInt()
  @Min(1)
  @Max(60)
  months: number;

  @IsLabelName()
  card: string;

  @IsLabelName()
  category: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(600)
  @Matches(PERIOD_RE, { each: true, message: 'prepaidPeriods는 YYYY-MM 목록이어야 해요.' })
  prepaidPeriods?: string[];
  /** 같은 날짜 안의 순서 (끌어서 바꾼 것) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number;
}

export class UpdateInstallmentDto {
  @IsOptional()
  @Matches(DATE_RE)
  purchaseDate?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(AMOUNT_MAX)
  monthlyAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  months?: number;

  @IsOptional()
  @IsLabelName()
  card?: string;

  @IsOptional()
  @IsLabelName()
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(600)
  @Matches(PERIOD_RE, { each: true, message: 'prepaidPeriods는 YYYY-MM 목록이어야 해요.' })
  prepaidPeriods?: string[];
  /** 같은 날짜 안의 순서 (끌어서 바꾼 것) */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100000)
  order?: number;
}
