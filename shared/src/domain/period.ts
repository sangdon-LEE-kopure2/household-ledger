/**
 * "기간" = 가계부의 한 달.
 * 사용자마다 시작일(startDay)이 다르다. startDay가 18이면 12/18 ~ 1/17이 "2026-12" 기간.
 * startDay가 1이면 달력 월과 같다.
 * 기간 키는 시작하는 달의 YYYY-MM.
 */
import { toDateString } from '../utils.js';
import type { LabelOption } from '../constants/labels.js';

export interface PeriodSettings {
  /** 기간 시작일 (1~28) */
  startDay: number;
  /** 카드 결제일 (1~28). 표시용 */
  payDay?: number;
}

export const DEFAULT_PERIOD: PeriodSettings = { startDay: 1 };

const parse = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return { y, m, d };
};

const key = (y: number, m: number) => {
  const dt = new Date(y, m - 1, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
};

/** 날짜가 속한 기간 키 */
export function periodOf(date: string, s: PeriodSettings): string {
  const { y, m, d } = parse(date);
  return d >= s.startDay ? key(y, m) : key(y, m - 1);
}

export function currentPeriod(s: PeriodSettings): string {
  return periodOf(toDateString(new Date()), s);
}

export function shiftPeriod(period: string, delta: number): string {
  const [y, m] = period.split('-').map(Number);
  return key(y, m + delta);
}

/** 두 기간 사이 개월 수 (b - a) */
export function periodDiff(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}

/** 기간의 첫날·마지막날 (YYYY-MM-DD) */
export function periodRange(period: string, s: PeriodSettings): { start: string; end: string } {
  const [y, m] = period.split('-').map(Number);
  const start = new Date(y, m - 1, s.startDay);
  const end = new Date(y, m, s.startDay - 1); // 다음 달 시작일 전날
  return { start: toDateString(start), end: toDateString(end) };
}

export function inPeriod(date: string, period: string, s: PeriodSettings): boolean {
  return periodOf(date, s) === period;
}

/** 기간 안에서 "매월 day일"에 해당하는 날짜. 그 달에 없는 날(31일 등)은 말일로. */
export function dateInPeriod(period: string, day: number, s: PeriodSettings): string {
  const [y, m] = period.split('-').map(Number);
  const month = day >= s.startDay ? m : m + 1;
  const last = new Date(y, month, 0).getDate();
  return toDateString(new Date(y, month - 1, Math.min(day, last)));
}

/** 기간 끝난 뒤 처음 오는 결제일 */
export function paymentDate(period: string, s: PeriodSettings): string | null {
  if (!s.payDay) return null;
  const { end } = periodRange(period, s);
  const { y, m, d } = parse(end);
  const sameMonth = s.payDay > d;
  return toDateString(new Date(y, sameMonth ? m - 1 : m, s.payDay));
}

/**
 * 카드마다 이용기간이 다르다 (예: 국민 18일~17일, 현대 20일~19일).
 * 카드에 시작일이 있으면 그 날, 없으면 사용자의 기본 시작일.
 * 같은 기간 키("2026-12")는 카드가 달라도 같은 결제 달을 뜻한다.
 */
export function cardPeriod(s: PeriodSettings, cards: readonly LabelOption[], card: string): PeriodSettings {
  const startDay = cards.find((c) => c.name === card)?.startDay;
  return startDay ? { ...s, startDay } : s;
}

export interface PeriodSpan {
  /** 가장 이른 시작일 ~ 가장 늦은 끝날 (화면 표시용) */
  start: string;
  end: string;
  /** 시작일이 기본값과 다른 카드가 있으면, 시작일별 카드와 기간 */
  groups: { startDay: number; cards: string[]; start: string; end: string }[];
}

/** 이 기간에 카드들의 이용기간을 모두 덮는 범위와 시작일별 묶음 */
export function periodSpan(period: string, s: PeriodSettings, cards: readonly LabelOption[]): PeriodSpan {
  const byDay = new Map<number, string[]>();
  for (const c of cards) {
    const d = c.startDay ?? s.startDay;
    byDay.set(d, [...(byDay.get(d) ?? []), c.name]);
  }
  if (byDay.size === 0) byDay.set(s.startDay, []);
  const groups = [...byDay.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([startDay, names]) => ({ startDay, cards: names, ...periodRange(period, { ...s, startDay }) }));
  return {
    start: groups[0].start,
    end: groups[groups.length - 1].end,
    groups: groups.length > 1 ? groups : [],
  };
}

/** 이 기간에 들어가는 일시불 (각 내역은 그 카드의 이용기간으로 판단) */
export function transactionsInPeriod<T extends { date: string; card: string }>(
  list: T[],
  period: string,
  s: PeriodSettings,
  cards: readonly LabelOption[],
): T[] {
  return list.filter((t) => periodOf(t.date, cardPeriod(s, cards, t.card)) === period);
}
