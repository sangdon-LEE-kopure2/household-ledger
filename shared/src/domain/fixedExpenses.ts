/**
 * 고정지출을 기간마다 펼쳐서 보여 주기.
 * 저장은 "매월 day일, 기본 금액, 시작 기간(~해지 기간)" 한 건이고,
 * 기간마다 그 기간의 결제 날짜·금액(따로 고친 금액이 있으면 그 값)·선결제 여부를 계산한다.
 */
import { compareDateOrder } from './order.js';
import type { FixedExpense } from '../types.js';
import type { LabelOption } from '../constants/labels.js';
import { cardPeriod, dateInPeriod, periodDiff, periodRange, type PeriodSettings } from './period.js';
import { toDateString } from '../utils.js';

export interface FixedInPeriod {
  item: FixedExpense;
  /** 이 기간의 결제 날짜 */
  date: string;
  /** 이 기간 금액 (따로 고친 값이 있으면 그 값) */
  amount: number;
  /** 이 기간 결제분을 선결제했는지 */
  prepaid: boolean;
}

// 이 기간에 나오는지: 시작 기간 이후이고, 해지했다면 해지 기간까지
export function isActive(item: FixedExpense, period: string): boolean {
  if (periodDiff(item.startPeriod, period) < 0) return false;
  if (item.endPeriod && periodDiff(item.endPeriod, period) > 0) return false;
  return true;
}

/**
 * 계좌이체는 카드 이용기간과 상관없이, 기간이 끝나는 달(=결제하는 달)의 day일에 나간다.
 * 예: 기간 12/18~1/17이면 계좌이체는 1월 2일, 1월 25일 등. (달력 월 기준이면 같은 달)
 */
function transferDate(period: string, day: number, s: PeriodSettings): string {
  const [y, m] = periodRange(period, s).end.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return toDateString(new Date(y, m - 1, Math.min(day, last)));
}

/** 이 기간의 고정지출. 카드는 그 카드의 이용기간 안 날짜, 계좌이체는 기본 기간이 끝나는 달 */
export function fixedInPeriod(
  list: FixedExpense[],
  period: string,
  s: PeriodSettings,
  cards: readonly LabelOption[] = [],
): FixedInPeriod[] {
  return list
    .filter((item) => isActive(item, period))
    .map((item) => ({
      item,
      // 카드는 그 카드의 이용기간 안 날짜, 계좌이체는 결제하는 달 날짜
      date:
        item.method === '계좌이체'
          ? transferDate(period, item.day, s)
          : dateInPeriod(period, item.day, cardPeriod(s, cards, item.method)),
      // 이 기간만 따로 고친 금액이 있으면 그 값
      amount: item.amountByPeriod?.[period] ?? item.amount,
      prepaid: item.prepaidPeriods?.includes(period) ?? false,
    }))
    .sort(
      compareDateOrder(
        (x) => x.date,
        (x) => x.item.order,
      ),
    );
}

/** 계좌이체를 월초(1~15일)/월말(16일~)로 나눌 때 */
export const isEarlyMonth = (date: string) => Number(date.slice(8, 10)) <= 15;
