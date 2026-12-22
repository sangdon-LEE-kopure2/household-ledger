// 샘플 데이터 전용. 실제 거래 내역은 절대 넣지 않는다.
// 사용처 이름에 "샘플/예시/테스트"를 붙여 실데이터가 아님을 알 수 있게 한다.
import { currentPeriod, DEFAULT_PERIOD } from '../domain/period.js';
import type { NewFixedExpense, NewInstallment, NewTransaction } from '../types.js';
import { toDateString } from '../utils.js';

/** 이번 달 안에서 n일 전 날짜 (월초면 1일로 고정) */
function daysAgoThisMonth(n: number): string {
  const today = new Date();
  const day = Math.max(1, today.getDate() - n);
  return toDateString(new Date(today.getFullYear(), today.getMonth(), day));
}

function monthsAgo(n: number, day: number): string {
  const today = new Date();
  return toDateString(new Date(today.getFullYear(), today.getMonth() - n, day));
}

export function makeSampleData(): {
  transactions: NewTransaction[];
  installments: NewInstallment[];
  fixedExpenses: NewFixedExpense[];
} {
  const start = currentPeriod(DEFAULT_PERIOD);
  return {
    transactions: [
      {
        date: daysAgoThisMonth(5),
        place: '샘플마트',
        amount: 53200,
        card: '삼성',
        category: '장보기',
        content: '샘플 장보기',
        note: '',
      },
      {
        date: daysAgoThisMonth(4),
        place: '예시주유소',
        amount: 60000,
        card: '현대',
        category: '차량유지비',
        content: '주유 (예시)',
        note: '',
      },
      {
        date: daysAgoThisMonth(3),
        place: '테스트식당',
        amount: 12000,
        card: '국민',
        category: '식비',
        content: '점심 (예시)',
        note: '샘플 데이터',
      },
      {
        date: daysAgoThisMonth(2),
        place: '샘플카페',
        amount: 4500,
        card: '국민',
        category: '간식·커피',
        content: '아메리카노 (예시)',
        note: '',
      },
      {
        date: daysAgoThisMonth(1),
        place: '예시약국',
        amount: 8900,
        card: 'BC',
        category: '약·병원비',
        content: '감기약 (예시)',
        note: '',
      },
    ],
    installments: [
      {
        purchaseDate: monthsAgo(1, 10),
        place: '샘플가전',
        monthlyAmount: 50000,
        months: 3,
        card: '롯데',
        category: '집·용품',
        content: '청소기 (예시)',
        note: '',
      },
      {
        purchaseDate: monthsAgo(0, 2),
        place: '예시여행사',
        monthlyAmount: 120000,
        months: 2,
        card: '현대',
        category: '여행',
        content: '항공권 (예시)',
        note: '',
      },
    ],
    fixedExpenses: [
      {
        day: 5,
        place: '샘플통신',
        amount: 33000,
        method: '롯데',
        content: '휴대폰비 (예시)',
        note: '',
        startPeriod: start,
      },
      {
        day: 20,
        place: '예시관리사무소',
        amount: 120000,
        method: '삼성',
        content: '관리비 (예시)',
        note: '',
        startPeriod: start,
      },
      {
        day: 25,
        place: '샘플은행',
        amount: 100000,
        method: '계좌이체',
        content: '적금 (예시)',
        note: '',
        startPeriod: start,
      },
    ],
  };
}
