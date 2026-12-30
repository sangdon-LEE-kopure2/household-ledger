/**
 * 카드·카테고리 목록의 모양, 기본 목록, 검사 함수.
 * 검사는 화면(카드·카테고리 패널)과 서버(PUT /me/labels)가 같은 함수를 써서 규칙이 어긋나지 않게 한다.
 */
import { DEFAULT_CARDS } from './cards.js';
import { DEFAULT_CATEGORIES } from './categories.js';
import { TRANSFER } from './payMethods.js';

/** 카드·카테고리 한 개 (이름 + 배지 색) */
export interface LabelOption {
  name: string;
  /** #rrggbb */
  color: string;
  /** 카드만: 이용기간 시작일 (1~28). 없으면 사용자의 기본 시작일 (기간 설정) */
  startDay?: number;
}

/** 사용자별 카드·카테고리 목록 (순서 = 입력 칸의 번호) */
export interface LabelSettings {
  cards: LabelOption[];
  categories: LabelOption[];
}

export type LabelKind = 'card' | 'category';

/** 이름 바꾸기: { 옛 이름: 새 이름 } */
export interface LabelRenames {
  cards?: Record<string, string>;
  categories?: Record<string, string>;
}

export const LABEL_NAME_MAX = 20;
export const LABEL_COUNT_MAX = 50;
/** 가져오기로 새로 생긴 이름에 붙이는 기본 색 */
export const NEW_LABEL_COLOR = '#bdbdbd';

// 새 사용자용 기본 목록 (원본이 바뀌지 않게 복사본을 만든다)
export const defaultLabels = (): LabelSettings => ({
  cards: DEFAULT_CARDS.map((c) => ({ ...c })),
  categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
});

// '#a4c2f4' 같은 6자리 색만 허용
const HEX = /^#[0-9a-f]{6}$/i;

// 목록 하나 검사: 개수, 빈 이름·공백·길이·중복, 색 형식, 시작일(카드만 1~28)
function checkList(list: unknown, what: string, isCard: boolean): string | null {
  if (!Array.isArray(list)) return `${what} 목록 형식 오류`;
  if (list.length === 0) return `${what}는 1개 이상 있어야 해요.`;
  if (list.length > LABEL_COUNT_MAX) return `${what}는 ${LABEL_COUNT_MAX}개까지 만들 수 있어요.`;
  const seen = new Set<string>();
  for (const item of list) {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name) return `${what} 이름이 비어 있어요.`;
    if (name !== item.name) return `${what} 이름 앞뒤에 공백이 있어요: "${item.name}"`;
    if (name.length > LABEL_NAME_MAX) return `${what} 이름은 ${LABEL_NAME_MAX}자까지예요: "${name}"`;
    if (isCard && name === TRANSFER) return `"${TRANSFER}"는 카드 이름으로 쓸 수 없어요.`;
    if (seen.has(name)) return `${what} 이름이 겹쳐요: "${name}"`;
    if (typeof item.color !== 'string' || !HEX.test(item.color)) return `"${name}" 색상 형식 오류`;
    if (item.startDay !== undefined) {
      if (!isCard) return `카테고리에는 시작일을 둘 수 없어요: "${name}"`;
      if (!Number.isInteger(item.startDay) || item.startDay < 1 || item.startDay > 28)
        return `"${name}" 시작일은 1~28로 넣어 주세요.`;
    }
    seen.add(name);
  }
  return null;
}

/** 목록이 올바르면 null, 아니면 오류 문구 */
export function validateLabels(labels: LabelSettings): string | null {
  return checkList(labels?.cards, '카드', true) ?? checkList(labels?.categories, '카테고리', false);
}

/**
 * 이름 바꾸기 검사: 옛 이름은 원래 목록에, 새 이름은 새 목록에 있어야 한다.
 * 올바르면 null, 아니면 오류 문구
 */
export function validateRenames(before: LabelSettings, after: LabelSettings, renames: LabelRenames = {}) {
  const pairs: [Record<string, string> | undefined, LabelOption[], LabelOption[], string][] = [
    [renames.cards, before.cards, after.cards, '카드'],
    [renames.categories, before.categories, after.categories, '카테고리'],
  ];
  for (const [map, oldList, newList, what] of pairs) {
    for (const [from, to] of Object.entries(map ?? {})) {
      if (!oldList.some((o) => o.name === from)) return `바꿀 ${what} "${from}"이(가) 원래 목록에 없어요.`;
      if (!newList.some((o) => o.name === to)) return `새 ${what} 이름 "${to}"이(가) 새 목록에 없어요.`;
    }
  }
  return null;
}

/** 새 목록에서 빠진 이름 (이름 바꾸기로 옮겨진 것은 빼고) */
// 서버에서 사용: 지운 이름을 쓰는 내역이 있는지 확인할 때
export function removedLabels(before: LabelSettings, after: LabelSettings, renames: LabelRenames = {}) {
  const gone = (oldList: LabelOption[], newList: LabelOption[], map: Record<string, string> = {}) =>
    oldList.map((o) => o.name).filter((n) => !newList.some((o) => o.name === n) && !(n in map));
  return {
    cards: gone(before.cards, after.cards, renames.cards),
    categories: gone(before.categories, after.categories, renames.categories),
  };
}

/** 쓰인 이름 중 목록에 없는 것을 회색으로 덧붙인 목록 (가져오기에서 사용) */
export function withMissingLabels(
  labels: LabelSettings,
  used: { cards: string[]; categories: string[] },
): { labels: LabelSettings; added: { cards: string[]; categories: string[] } } {
  // 목록에 없는 이름만 골라 회색으로 뒤에 붙인다 (계좌이체는 카드가 아니므로 제외)
  const add = (list: LabelOption[], names: string[], skip?: string) => {
    const missing = [...new Set(names)].filter((n) => n && n !== skip && !list.some((o) => o.name === n));
    return { list: [...list, ...missing.map((name) => ({ name, color: NEW_LABEL_COLOR }))], missing };
  };
  const cards = add(labels.cards, used.cards, TRANSFER);
  const categories = add(labels.categories, used.categories);
  return {
    labels: { cards: cards.list, categories: categories.list },
    added: { cards: cards.missing, categories: categories.missing },
  };
}
