/**
 * 이번 기간 합계 계산 (요약 카드의 모든 숫자).
 * 입력: 이번 기간으로 이미 걸러진 일시불·할부·고정지출 목록.
 * 합계 구조
 *   카드 합계 = 일시불 + 카드 고정지출 + 할부
 *   총합      = 카드 합계 + 계좌이체 고정지출
 *   선결제한 줄은 모든 합계에서 빠지고, 뺀 금액은 prepaid로 따로 알려 준다.
 */
import { UNKNOWN_COLOR } from '../constants/colors.js';
import { defaultLabels, type LabelOption, type LabelSettings } from '../constants/labels.js';
import { TRANSFER } from '../constants/payMethods.js';
import type { Transaction } from '../types.js';
import type { FixedInPeriod } from './fixedExpenses.js';
import type { InstallmentInPeriod } from './installments.js';

export interface NamedTotal {
  name: string;
  color: string;
  total: number;
}

export interface MonthTotals {
  /** 일시불 (직접 입력한 것) */
  oneTime: number;
  /** 카드 고정지출 */
  fixedCard: number;
  /** 할부 */
  installment: number;
  /** 카드 합계 = 일시불 + 카드 고정지출 + 할부 */
  card: number;
  /** 계좌이체 고정지출 */
  transfer: number;
  /** 총합 = 카드 합계 + 계좌이체 (선결제 뺀 남은 금액) */
  total: number;
  /** 선결제해서 위 합계들에서 뺀 금액 */
  prepaid: number;
  count: number;
  /** 카드별: 일시불 + 할부 + 카드 고정지출 */
  byCard: NamedTotal[];
  /** 카테고리별: 일시불 + 할부 (고정지출은 카테고리 없음) */
  byCategory: NamedTotal[];
}

// 숫자 배열 더하기
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** 목록 + 목록에 없지만 내역에 쓰인 이름(회색) — 합계가 빠지지 않게 */
const withUnknown = (list: LabelOption[], used: string[]): LabelOption[] => [
  ...list,
  ...[...new Set(used)]
    .filter((n) => !list.some((o) => o.name === n))
    .map((name) => ({ name, color: UNKNOWN_COLOR })),
];

export function monthTotals(
  allTx: Transaction[],
  allInst: InstallmentInPeriod[],
  allFixed: FixedInPeriod[],
  labels: LabelSettings = defaultLabels(),
): MonthTotals {
  // 선결제한 줄은 모든 합계에서 뺀다 (예전 시트의 SUMIF(비고,"",금액)과 같다)
  const prepaid =
    sum(allTx.filter((t) => t.prepaid).map((t) => t.amount)) +
    sum(allInst.filter((x) => x.prepaid).map((x) => x.item.monthlyAmount)) +
    sum(allFixed.filter((f) => f.prepaid).map((f) => f.amount));
  const transactions = allTx.filter((t) => !t.prepaid);
  const installments = allInst.filter((x) => !x.prepaid);
  const fixed = allFixed.filter((f) => !f.prepaid);
  const oneTime = sum(transactions.map((t) => t.amount));
  const installment = sum(installments.map((x) => x.item.monthlyAmount));
  const fixedCard = sum(fixed.filter((f) => f.item.method !== '계좌이체').map((f) => f.amount));
  const transfer = sum(fixed.filter((f) => f.item.method === '계좌이체').map((f) => f.amount));
  const card = oneTime + fixedCard + installment;

  // 카드별 합계: 목록의 카드 순서대로, 목록에 없는 카드(지운 카드 등)도 회색으로 포함
  const usedCards = [
    ...transactions.map((t) => t.card),
    ...installments.map((x) => x.item.card),
    ...fixed.map((f) => f.item.method).filter((m) => m !== TRANSFER),
  ];
  const byCard = withUnknown(labels.cards, usedCards).map((c) => ({
    ...c,
    total:
      sum(transactions.filter((t) => t.card === c.name).map((t) => t.amount)) +
      sum(installments.filter((x) => x.item.card === c.name).map((x) => x.item.monthlyAmount)) +
      sum(fixed.filter((f) => f.item.method === c.name).map((f) => f.amount)),
  }));

  // 카테고리별 합계: 고정지출은 카테고리가 없어서 일시불 + 할부만
  const usedCategories = [
    ...transactions.map((t) => t.category),
    ...installments.map((x) => x.item.category),
  ];
  const byCategory = withUnknown(labels.categories, usedCategories).map((c) => ({
    ...c,
    total:
      sum(transactions.filter((t) => t.category === c.name).map((t) => t.amount)) +
      sum(installments.filter((x) => x.item.category === c.name).map((x) => x.item.monthlyAmount)),
  }));

  return {
    oneTime,
    fixedCard,
    installment,
    card,
    transfer,
    total: card + transfer,
    prepaid,
    count: allTx.length + allInst.length + allFixed.length,
    byCard,
    byCategory,
  };
}
