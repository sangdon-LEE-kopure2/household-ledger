import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { CARD_NAMES, CATEGORY_NAMES, DATE_RE } from '../common/ledger-values.js';

export class CreateInstallmentDto {
  @Matches(DATE_RE, { message: 'purchaseDate는 YYYY-MM-DD 형식이어야 해요.' })
  purchaseDate: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place: string;

  @IsInt()
  @Min(1)
  monthlyAmount: number;

  @IsInt()
  @Min(1)
  @Max(60)
  months: number;

  @IsIn(CARD_NAMES)
  card: string;

  @IsIn(CATEGORY_NAMES)
  category: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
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
  monthlyAmount?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(60)
  months?: number;

  @IsOptional()
  @IsIn(CARD_NAMES)
  card?: string;

  @IsOptional()
  @IsIn(CATEGORY_NAMES)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  content?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
