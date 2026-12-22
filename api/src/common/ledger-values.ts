import { applyDecorators } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { LABEL_NAME_MAX } from '@household-ledger/shared';

/**
 * 카드·카테고리·결제수단 이름 칸. 모양만 여기서 보고,
 * "그 사용자 목록에 있는 이름인지"는 서비스에서 LabelsService.assertKnown으로 검사한다.
 */
export const IsLabelName = () => applyDecorators(IsString(), MinLength(1), MaxLength(LABEL_NAME_MAX));

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const PERIOD_RE = /^\d{4}-\d{2}$/;

/** "2026-12-18" ↔ DB date 컬럼 (UTC 자정) */
export const toDbDate = (date: string) => new Date(`${date}T00:00:00.000Z`);
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10);
