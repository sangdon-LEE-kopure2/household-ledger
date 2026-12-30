/**
 * 같은 날짜 안의 순서 (목록에서 끌어서 바꾸는 것).
 * 목록은 날짜순이 기본이고, 같은 날짜끼리만 order(작을수록 위)로 줄 세운다.
 * order가 없는 항목(예전 데이터·새로 입력한 것)은 그 날짜의 맨 아래, 입력한 순서대로.
 */
export interface Ordered {
  id: string;
  order?: number;
}

const ORDER_MAX = Number.MAX_SAFE_INTEGER;

/** 날짜 → 순서로 비교 (Array.sort는 안정 정렬이라, 둘 다 같으면 원래 순서 = 입력 순서) */
export const compareDateOrder =
  <T>(dateOf: (t: T) => string, orderOf: (t: T) => number | undefined) =>
  (a: T, b: T) =>
    dateOf(a).localeCompare(dateOf(b)) || (orderOf(a) ?? ORDER_MAX) - (orderOf(b) ?? ORDER_MAX);

/**
 * fromId를 toId 자리로 옮긴다. 둘이 같은 묶음(같은 날짜)일 때만.
 * sorted: 지금 화면에 보이는 순서. 돌려주는 것: order가 바뀐 항목만 (새 order 포함)
 */
export function moveWithinGroup<T extends Ordered>(
  sorted: readonly T[],
  groupOf: (t: T) => string,
  fromId: string,
  toId: string,
): T[] {
  const from = sorted.find((t) => t.id === fromId);
  const to = sorted.find((t) => t.id === toId);
  if (!from || !to || from === to || groupOf(from) !== groupOf(to)) return [];
  const group = sorted.filter((t) => groupOf(t) === groupOf(from));
  const i = group.indexOf(from);
  const j = group.indexOf(to);
  group.splice(i, 1);
  group.splice(j, 0, from);
  const changed: T[] = [];
  group.forEach((t, k) => {
    if (t.order !== k) changed.push({ ...t, order: k });
  });
  return changed;
}

/** 같은 묶음 안에서 바로 위(-1)·아래(+1) 항목의 id. 없으면 null (키보드로 옮길 때) */
export function neighborInGroup<T extends Ordered>(
  sorted: readonly T[],
  groupOf: (t: T) => string,
  id: string,
  dir: -1 | 1,
): string | null {
  const i = sorted.findIndex((t) => t.id === id);
  const n = sorted[i + dir];
  return i >= 0 && n && groupOf(n) === groupOf(sorted[i]) ? n.id : null;
}
