/**
 * 할부 회차·잔액 계산. 저장된 값은 구매일·월 결제액·개월 수뿐이고,
 * "이번이 몇 회차인지"는 보고 있는 기간에 따라 그때그때 계산한다.
 * 예) 6개월 할부, 구매일이 2026-10 기간 → 2026-10: 1회차, 2026-12: 3회차(잔액 = 월액 × 3), 2027-04 이후: 안 나옴
 */
import { compareDateOrder } from './order.js';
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
  // 1) 할부마다 이번 회차·잔액 계산 → 2) 시작 전(0회차 이하)·다 갚은(개월 수 초과) 할부는 빼기
  // 3) 구매일순, 같은 날은 끌어서 정한 순서로 정렬
  return list
    .map((item) => {
      // 구매일이 속한 기간(그 카드의 이용기간 기준)을 1회차로
      const round = periodDiff(periodOf(item.purchaseDate, cardPeriod(s, cards, item.card)), period) + 1;
      return {
        item,
        round,
        remaining: item.monthlyAmount * (item.months - round),
        prepaid: item.prepaidPeriods?.includes(period) ?? false,
      };
    })
    .filter((x) => x.round >= 1 && x.round <= x.item.months)
    .sort(
      compareDateOrder(
        (x) => x.item.purchaseDate,
        (x) => x.item.order,
      ),
    );
}
