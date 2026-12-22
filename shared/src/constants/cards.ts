export const CARDS = [
  { name: '국민', color: '#ffff00' },
  { name: 'BC', color: '#e6b8af' },
  { name: '현대', color: '#00ff00' },
  { name: '롯데', color: '#bf9000' },
  { name: '삼성', color: '#a4c2f4' },
  { name: '현대백화점', color: '#93c47d' },
] as const;

export type CardName = (typeof CARDS)[number]['name'];
