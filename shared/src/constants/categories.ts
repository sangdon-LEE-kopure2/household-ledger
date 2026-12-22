import type { LabelOption } from './labels.js';

/** 새 사용자가 처음 받는 카테고리 목록. 사용자는 "카드·카테고리" 관리에서 바꿀 수 있다. */
export const DEFAULT_CATEGORIES: readonly LabelOption[] = [
  { name: '집·용품', color: '#ffccff' },
  { name: '차량유지비', color: '#cfe2f3' },
  { name: '장보기', color: '#d9ead3' },
  { name: '식비', color: '#fff2cc' },
  { name: '간식·커피', color: '#e69138' },
  { name: '회사지출', color: '#e6b8af' },
  { name: '술값', color: '#3c78d8' },
  { name: '쇼핑', color: '#46bdc6' },
  { name: '약·병원비', color: '#34a853' },
  { name: '여행', color: '#fbbc04' },
  { name: '기타', color: '#bdbdbd' },
  { name: '경조사비', color: '#b4a7d6' },
  { name: '키즈 활동', color: '#ff00ff' },
];

/** 카테고리 이름 (사용자가 정한 목록의 이름) */
export type CategoryName = string;
