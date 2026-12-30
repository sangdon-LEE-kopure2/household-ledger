import type { LabelOption } from './labels.js';

/** 목록에 없는 이름(지운 카드 등)에 쓰는 회색 */
export const UNKNOWN_COLOR = '#cccccc';

// 이름으로 배지 색 찾기. 목록에 없으면 회색
export const labelColor = (options: readonly LabelOption[], name: string) =>
  options.find((o) => o.name === name)?.color ?? UNKNOWN_COLOR;
