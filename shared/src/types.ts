import type { CardName } from './constants/cards.js';
import type { CategoryName } from './constants/categories.js';

/** 일시불 */
export interface Transaction {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** 사용처 (가게 이름 등) */
  place: string;
  /** 원 단위 정수 */
  amount: number;
  card: CardName;
  category: CategoryName;
  /** 내용 (무엇을 샀는지) */
  content: string;
  /** 선결제(결제일 전에 미리 냄, 현금 등). true면 합계에서 뺀다 */
  prepaid?: boolean;
}

export type NewTransaction = Omit<Transaction, 'id'>;

/** 할부. 구매일이 속한 기간이 1회차이고, 매 기간 monthlyAmount씩 months회 결제한다. */
export interface Installment {
  id: string;
  /** 구매일 YYYY-MM-DD */
  purchaseDate: string;
  place: string;
  /** 월 결제액 */
  monthlyAmount: number;
  /** 총 개월 수 */
  months: number;
  card: CardName;
  category: CategoryName;
  content: string;
  /** 선결제한 기간들 (YYYY-MM). 그 기간 결제분만 합계에서 뺀다 */
  prepaidPeriods?: string[];
}

export type NewInstallment = Omit<Installment, 'id'>;

/** 고정지출 결제수단: 사용자의 카드 이름 또는 '계좌이체' */
export type PayMethod = CardName | '계좌이체';

/** 고정지출. 한 번 등록하면 매 기간 자동으로 나온다. */
export interface FixedExpense {
  id: string;
  /** 매월 결제일 (1~31) */
  day: number;
  place: string;
  /** 기본 금액 */
  amount: number;
  method: PayMethod;
  content: string;
  /** 선결제한 기간들 (YYYY-MM). 그 기간 결제분만 합계에서 뺀다 */
  prepaidPeriods?: string[];
  /** 처음 나오는 기간 (YYYY-MM) */
  startPeriod: string;
  /** 해지한 경우, 마지막으로 나오는 기간 (YYYY-MM) */
  endPeriod?: string;
  /** 기간별로 금액이 기본값과 다를 때 { "2026-12": 150000 } */
  amountByPeriod?: Record<string, number>;
}

export type NewFixedExpense = Omit<FixedExpense, 'id'>;
