import { IsInt, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';
import { IsLabelName, DATE_RE } from '../common/ledger-values.js';

export class CreateTransactionDto {
  @Matches(DATE_RE, { message: 'date는 YYYY-MM-DD 형식이어야 해요.' })
  date: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place: string;

  @IsInt()
  @Min(1)
  amount: number;

  @IsLabelName()
  card: string;

  @IsLabelName()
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

export class UpdateTransactionDto {
  @IsOptional()
  @Matches(DATE_RE, { message: 'date는 YYYY-MM-DD 형식이어야 해요.' })
  date?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  place?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  amount?: number;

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
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class ListQueryDto {
  @IsOptional()
  @Matches(DATE_RE)
  from?: string;

  @IsOptional()
  @Matches(DATE_RE)
  to?: string;
}
