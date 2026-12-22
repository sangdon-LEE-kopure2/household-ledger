import { CARDS } from '../constants/cards.js';
import { CATEGORIES } from '../constants/categories.js';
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
  /** 총합 = 카드 합계 + 계좌이체 */
  total: number;
  count: number;
  /** 카드별: 일시불 + 할부 + 카드 고정지출 */
  byCard: NamedTotal[];
  /** 카테고리별: 일시불 + 할부 (고정지출은 카테고리 없음) */
  byCategory: NamedTotal[];
}

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

export function monthTotals(
  transactions: Transaction[],
  installments: InstallmentInPeriod[],
  fixed: FixedInPeriod[],
): MonthTotals {
  const oneTime = sum(transactions.map((t) => t.amount));
  const installment = sum(installments.map((x) => x.item.monthlyAmount));
  const fixedCard = sum(fixed.filter((f) => f.item.method !== '계좌이체').map((f) => f.amount));
  const transfer = sum(fixed.filter((f) => f.item.method === '계좌이체').map((f) => f.amount));
  const card = oneTime + fixedCard + installment;

  const byCard = CARDS.map((c) => ({
    ...c,
    total:
      sum(transactions.filter((t) => t.card === c.name).map((t) => t.amount)) +
      sum(installments.filter((x) => x.item.card === c.name).map((x) => x.item.monthlyAmount)) +
      sum(fixed.filter((f) => f.item.method === c.name).map((f) => f.amount)),
  }));

  const byCategory = CATEGORIES.map((c) => ({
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
    count: transactions.length + installments.length + fixed.length,
    byCard,
    byCategory,
  };
}
