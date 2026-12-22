import type { LabelOption } from './labels.js';

/** 고정지출 결제수단은 "사용자의 카드 + 계좌이체". 계좌이체는 카드 이름으로 쓸 수 없다. */
export const TRANSFER = '계좌이체';
export const TRANSFER_COLOR = '#e0e0e0';

export const payMethodOptions = (cards: readonly LabelOption[]): LabelOption[] => [
  ...cards,
  { name: TRANSFER, color: TRANSFER_COLOR },
];
