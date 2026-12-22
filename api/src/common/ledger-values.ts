import { CARDS, CATEGORIES, PAY_METHODS } from '@household-ledger/shared';

/** 입력값 검사에 쓰는 허용 값 (색상표와 같은 shared 상수에서 가져온다) */
export const CARD_NAMES = CARDS.map((c) => c.name) as string[];
export const CATEGORY_NAMES = CATEGORIES.map((c) => c.name) as string[];
export const PAY_METHOD_NAMES = PAY_METHODS.map((m) => m.name) as string[];

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const PERIOD_RE = /^\d{4}-\d{2}$/;

/** "2026-12-18" ↔ DB date 컬럼 (UTC 자정) */
export const toDbDate = (date: string) => new Date(`${date}T00:00:00.000Z`);
export const fromDbDate = (d: Date) => d.toISOString().slice(0, 10);
