import { CARDS } from './cards.js';

/** 고정지출 결제수단: 카드 6종 + 계좌이체 */
export const TRANSFER_COLOR = '#e0e0e0';

export const PAY_METHODS = [...CARDS, { name: '계좌이체', color: TRANSFER_COLOR }] as const;

export const payMethodColor = (name: string) => PAY_METHODS.find((m) => m.name === name)?.color ?? '#ccc';
