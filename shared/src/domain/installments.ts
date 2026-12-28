import type { Installment } from '../types.js';
import type { LabelOption } from '../constants/labels.js';
import { cardPeriod, periodDiff, periodOf, type PeriodSettings } from './period.js';

export interface InstallmentInPeriod {
  item: Installment;
  /** 이번 회차 (1부터) */
  round: number;
  /** 이번 결제 후 남은 금액 */
  remaining: number;
  /** 이 기간 결제분을 선결제했는지 */
  prepaid: boolean;
}

/** 이 기간에 결제되는 할부들 (구매일이 그 카드의 기간으로 속한 기간이 1회차) */
export function installmentsInPeriod(
  list: Installment[],
  period: string,
  s: PeriodSettings,
  cards: readonly LabelOption[] = [],
): InstallmentInPeriod[] {
  return list
    .map((item) => {
      const round = periodDiff(periodOf(item.purchaseDate, cardPeriod(s, cards, item.card)), period) + 1;
      return {
        item,
        round,
        remaining: item.monthlyAmount * (item.months - round),
        prepaid: item.prepaidPeriods?.includes(period) ?? false,
      };
    })
    .filter((x) => x.round >= 1 && x.round <= x.item.months)
    .sort((a, b) => a.item.purchaseDate.localeCompare(b.item.purchaseDate));
}
