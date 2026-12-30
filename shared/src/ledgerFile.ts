import { compareDateOrder } from './domain/order.js';
import { LABEL_NAME_MAX } from './constants/labels.js';
import type {
  FixedExpense,
  Installment,
  NewFixedExpense,
  NewInstallment,
  NewTransaction,
  PayMethod,
  Transaction,
} from './types.js';

/**
 * 가져오기/내보내기 JSON 형식:
 * {
 *   "transactions":  [{ "date", "place", "amount", "card", "category", "content", "prepaid"? }],
 *   "installments":  [{ "purchaseDate", "place", "monthlyAmount", "months", "card", "category", "content", "prepaidPeriods"? }],
 *   "fixedExpenses": [{ "day", "place", "amount", "method", "content", "startPeriod", "endPeriod"?, "amountByPeriod"?, "prepaidPeriods"? }]
 * }
 * 배열 하나만 있으면 일시불(transactions)로 본다.
 * 예전 파일의 "note"(비고)는 버린다. 단 일시불 비고가 "선결제"·"현금"이면 선결제(prepaid)로 바꾼다.
 */
export interface LedgerFile {
  transactions: NewTransaction[];
  installments: NewInstallment[];
  fixedExpenses: NewFixedExpense[];
}

type Raw = Record<string, unknown>;

// 카드·카테고리는 사용자마다 다르므로 여기서는 이름 모양만 본다.
// 목록에 없는 이름은 가져올 때 사용자 목록에 회색으로 추가된다 (withMissingLabels).
// 들어온 값 검사 도구들. 파일은 사람이 직접 고칠 수도 있어서 모든 칸을 의심하고 확인한다
const isLabel = (v: unknown): v is string =>
  typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= LABEL_NAME_MAX;
const isCard = isLabel;
const isCategory = isLabel;
const isMethod = (v: unknown): v is PayMethod => isLabel(v);
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const isPeriod = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}$/.test(v);
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** 예전 비고 중 합계에서 빼던 값 */
export const isPrepaidNote = (v: unknown) => ['선결제', '현금'].includes(str(v));
const periods = (v: unknown): string[] | undefined => {
  if (!Array.isArray(v)) return undefined;
  const list = [...new Set(v.filter(isPeriod))].sort();
  return list.length ? list : undefined;
};
// '53,200원' 같은 글자 금액도 숫자로
const num = (v: unknown) => (typeof v === 'string' ? Number(v.replace(/[,원₩\s]/g, '')) : Number(v));

// 배열의 각 항목을 parse로 검사. 통과하면 결과에, 실패하면 'N번째: 이유'를 errors에 모은다 (한 건이 틀려도 나머지는 가져온다)
function parseList<T>(list: unknown, label: string, errors: string[], parse: (r: Raw) => T | string): T[] {
  if (list === undefined) return [];
  if (!Array.isArray(list)) {
    errors.push(`${label}: 배열이 아니에요`);
    return [];
  }
  const out: T[] = [];
  list.forEach((raw, i) => {
    const result = parse((raw ?? {}) as Raw);
    if (typeof result === 'string') errors.push(`${label} ${i + 1}번째: ${result}`);
    else out.push(result);
  });
  return out;
}

// 항목 하나 검사: 올바르면 저장할 모양으로, 아니면 오류 문구(글자)를 돌려준다
const parseTransaction = (r: Raw): NewTransaction | string => {
  const amount = num(r.amount);
  if (!isDate(r.date)) return '날짜 형식 오류';
  if (!str(r.place)) return '사용처 없음';
  if (!(amount > 0)) return '금액 오류';
  if (!isCard(r.card)) return `카드 이름 오류 "${String(r.card)}"`;
  if (!isCategory(r.category)) return `카테고리 이름 오류 "${String(r.category)}"`;
  return {
    date: r.date,
    place: str(r.place),
    amount: Math.round(amount),
    card: r.card,
    category: r.category,
    content: str(r.content),
    ...(r.prepaid === true || isPrepaidNote(r.note) ? { prepaid: true } : {}),
    ...orderOf(r),
  };
};

/** 같은 날짜 안 순서 (0 이상 정수만) */
const orderOf = (r: Raw): { order?: number } =>
  Number.isInteger(r.order) && (r.order as number) >= 0 && (r.order as number) <= 100000
    ? { order: r.order as number }
    : {};

const parseInstallment = (r: Raw): NewInstallment | string => {
  const monthlyAmount = num(r.monthlyAmount);
  const months = num(r.months);
  if (!isDate(r.purchaseDate)) return '구매일 형식 오류';
  if (!str(r.place)) return '사용처 없음';
  if (!(monthlyAmount > 0)) return '월 결제액 오류';
  if (!Number.isInteger(months) || months < 1) return '개월 수 오류';
  if (!isCard(r.card)) return `카드 이름 오류 "${String(r.card)}"`;
  if (!isCategory(r.category)) return `카테고리 이름 오류 "${String(r.category)}"`;
  return {
    purchaseDate: r.purchaseDate,
    place: str(r.place),
    monthlyAmount: Math.round(monthlyAmount),
    months,
    card: r.card,
    category: r.category,
    content: str(r.content),
    ...(periods(r.prepaidPeriods) ? { prepaidPeriods: periods(r.prepaidPeriods) } : {}),
    ...orderOf(r),
  };
};

const parseFixed = (r: Raw): NewFixedExpense | string => {
  const day = num(r.day);
  const amount = num(r.amount);
  if (!Number.isInteger(day) || day < 1 || day > 31) return '결제일 오류';
  if (!str(r.place)) return '사용처 없음';
  if (!(amount >= 0)) return '금액 오류';
  if (!isMethod(r.method)) return `결제수단 이름 오류 "${String(r.method)}"`;
  if (!isPeriod(r.startPeriod)) return '시작 기간(startPeriod) 형식 오류';
  const item: NewFixedExpense = {
    day,
    place: str(r.place),
    amount: Math.round(amount),
    method: r.method,
    content: str(r.content),
    startPeriod: r.startPeriod,
  };
  const pp = periods(r.prepaidPeriods);
  if (pp) item.prepaidPeriods = pp;
  if (isPeriod(r.endPeriod)) item.endPeriod = r.endPeriod;
  Object.assign(item, orderOf(r));
  if (r.amountByPeriod && typeof r.amountByPeriod === 'object')
    item.amountByPeriod = r.amountByPeriod as Record<string, number>;
  return item;
};

// 가져오기 입구: JSON 글자 → { 데이터, 오류 목록 }
export function parseLedgerFile(text: string): { data: LedgerFile; errors: string[] } {
  const empty: LedgerFile = { transactions: [], installments: [], fixedExpenses: [] };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { data: empty, errors: ['JSON 형식이 아니에요.'] };
  }
  const errors: string[] = [];
  const obj = (Array.isArray(json) ? { transactions: json } : (json ?? {})) as Raw;
  return {
    data: {
      transactions: parseList(obj.transactions, '일시불', errors, parseTransaction),
      installments: parseList(obj.installments, '할부', errors, parseInstallment),
      fixedExpenses: parseList(obj.fixedExpenses, '고정지출', errors, parseFixed),
    },
    errors,
  };
}

/** 파일에 쓰인 카드·카테고리 이름 (고정지출 결제수단은 카드로 친다) */
export const usedLabels = (data: LedgerFile) => ({
  cards: [
    ...data.transactions.map((t) => t.card),
    ...data.installments.map((t) => t.card),
    ...data.fixedExpenses.map((t) => t.method),
  ],
  categories: [...data.transactions.map((t) => t.category), ...data.installments.map((t) => t.category)],
});

/** 같은 항목인지 판단하는 키 (다시 가져와도 중복으로 안 들어가게) */
export const txKey = (t: NewTransaction) => ['tx', t.date, t.place, t.amount, t.card, t.content].join('|');
export const instKey = (t: NewInstallment) =>
  ['inst', t.purchaseDate, t.place, t.monthlyAmount, t.months, t.card].join('|');
export const fixedKey = (t: NewFixedExpense) => ['fixed', t.day, t.place, t.method, t.content].join('|');

// 내보낼 때 id는 뺀다 (가져올 때 새 id를 붙이므로)
const strip = <T extends { id: string }>({ id: _id, ...rest }: T) => rest;

// 내보내기: 보기 좋게 정렬하고 들여쓰기 2칸 JSON으로
export function toLedgerFile(data: {
  transactions: Transaction[];
  installments: Installment[];
  fixedExpenses: FixedExpense[];
}): string {
  const file: LedgerFile = {
    transactions: [...data.transactions]
      .sort(
        compareDateOrder(
          (t) => t.date,
          (t) => t.order,
        ),
      )
      .map(strip),
    installments: [...data.installments]
      .sort(
        compareDateOrder(
          (t) => t.purchaseDate,
          (t) => t.order,
        ),
      )
      .map(strip),
    fixedExpenses: [...data.fixedExpenses].sort((a, b) => a.day - b.day).map(strip),
  };
  return JSON.stringify(file, null, 2);
}
