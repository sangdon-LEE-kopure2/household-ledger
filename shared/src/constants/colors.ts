import type { LabelOption } from './labels.js';

/** 목록에 없는 이름(지운 카드 등)에 쓰는 회색 */
export const UNKNOWN_COLOR = '#cccccc';

export const labelColor = (options: readonly LabelOption[], name: string) =>
  options.find((o) => o.name === name)?.color ?? UNKNOWN_COLOR;
