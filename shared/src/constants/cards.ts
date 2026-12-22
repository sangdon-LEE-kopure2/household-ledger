import type { LabelOption } from './labels.js';

/** 새 사용자가 처음 받는 카드 목록. 사용자는 "카드·카테고리" 관리에서 바꿀 수 있다. */
export const DEFAULT_CARDS: readonly LabelOption[] = [
  { name: '국민', color: '#ffff00' },
  { name: 'BC', color: '#e6b8af' },
  { name: '현대', color: '#00ff00' },
  { name: '롯데', color: '#bf9000' },
  { name: '삼성', color: '#a4c2f4' },
  { name: '현대백화점', color: '#93c47d' },
];

/** 카드 이름 (사용자가 정한 목록의 이름) */
export type CardName = string;
