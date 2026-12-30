import { describe, expect, it } from 'vitest';
import {
  categoryFromHistory,
  inferDate,
  matchLabel,
  parseStatementText,
  toScreenshotRows,
} from '../src/index.js';

// OCR 결과 모양을 흉내 낸 가짜 글자 (실제 내역 아님). 아이콘 부스러기·잘못 읽은 글자도 일부러 넣었다
const LIGHT = `12월에 쓴 돈
[=]

1,234,560원
테스트카페                      4,500원
<8국민카드
샘플마트                            32,800원
현대카드

어제
예시주유소                 60,000원
현대카드
6525 테스트점                   3,200원
<8국민카드

25일 목요일
쿠팡                            27,900원
삼성카드
스타벅스 예시점                 6,300원
<8국민카드

24일 수요일
테스트약국        8,900원
8ㅇ카드
`;

const DARK = `25일 금요일

® 쿠팡               -79,650원
네이버 현대카드

Fs 예시철도             -30100원
8국민 다담카드(비이)

(93 테스트클럽 성남      -65,350¢
내<8국민 계좌

+ 환불상점  +5,000원
네이버 현대카드
`;

describe('parseStatementText (OCR 글자 → 줄)', () => {
  it('밝은 화면: 머리글 전은 오늘, 어제, "25일 목요일"은 제목의 월', () => {
    const rows = parseStatementText(LIGHT, '2026-12-28');
    expect(rows.map((r) => [r.month, r.day, r.place, r.amount, r.cardText])).toEqual([
      [12, 28, '테스트카페', 4500, '8국민카드'],
      [12, 28, '샘플마트', 32800, '현대카드'],
      [12, 27, '예시주유소', 60000, '현대카드'],
      [12, 27, '6525 테스트점', 3200, '8국민카드'],
      [12, 25, '쿠팡', 27900, '삼성카드'],
      [12, 25, '스타벅스 예시점', 6300, '8국민카드'],
      [12, 24, '테스트약국', 8900, '8ㅇ카드'],
    ]);
  });

  it('어두운 화면: 마이너스 금액, 아이콘 부스러기, "원"을 잘못 읽은 것, 입금(+)은 뺌', () => {
    const rows = parseStatementText(DARK, '2026-12-28');
    expect(rows.map((r) => [r.day, r.place, r.amount, r.cardText])).toEqual([
      [25, '쿠팡', 79650, '네이버 현대카드'],
      [25, '예시철도', 30100, '8국민 다담카드(비이)'],
      [25, '테스트클럽 성남', 65350, '내<8국민 계좌'],
    ]);
  });

  it('머리글을 잘못 읽어도 ("2521 특요일") 날짜로 알아본다', () => {
    expect(parseStatementText('12월에 쓴 돈\n2521 특요일\n쿠팡 -27,900원', '2026-12-28')[0]).toMatchObject({
      month: 12,
      day: 25,
    });
  });

  it('제목이 없으면 일만 보고 월을 정한다 (오늘보다 큰 일은 지난달)', () => {
    expect(parseStatementText('30일 화요일\n테스트 1,000원', '2027-01-05')[0]).toMatchObject({
      month: 12,
      day: 30,
    });
    expect(parseStatementText('3일 일요일\n테스트 1,000원', '2027-01-05')[0]).toMatchObject({
      month: 1,
      day: 3,
    });
  });
});

describe('미리보기 줄', () => {
  const labels = { cards: ['국민', '현대', '삼성'], categories: ['식비', '쇼핑', '교통'] };

  it('년도: 기준 날짜로 정하고, 연말·연초를 넘나들면 앞뒤 해로', () => {
    expect(inferDate(12, 27, '2026-12-28')).toBe('2026-12-27');
    expect(inferDate(12, 30, '2027-01-03')).toBe('2026-12-30');
    expect(inferDate(1, 2, '2026-12-31')).toBe('2027-01-02');
    expect(inferDate(2, 30, '2026-12-28')).toBeNull();
  });

  it('카드 이름 맞추기: 화면 글자 → 내 카드 하나일 때만', () => {
    expect(matchLabel('KB국민카드', labels.cards)).toBe('국민');
    expect(matchLabel('네이버 현대카드', labels.cards)).toBe('현대');
    expect(matchLabel('토스뱅크', labels.cards)).toBeNull();
    expect(matchLabel('삼성 현대', labels.cards)).toBeNull();
  });

  it('카테고리: 예전에 같은 사용처로 넣은 것 (최근 것, 없으면 가장 길게 겹치는 이름)', () => {
    const history = [
      { date: '2026-11-01', place: '쿠팡', category: '쇼핑' },
      { date: '2026-12-01', place: '쿠팡', category: '식비' },
      { date: '2026-12-02', place: '쿠팡이츠 테스트', category: '식비' },
      { date: '2026-12-03', place: '예시철도', category: '없는분류' },
    ];
    expect(categoryFromHistory('쿠팡', history, labels.categories)).toBe('식비');
    expect(categoryFromHistory('쿠팡이츠', history, labels.categories)).toBe('식비');
    expect(categoryFromHistory('예시철도', history, labels.categories)).toBeNull();
    expect(categoryFromHistory('처음가게', history, labels.categories)).toBeNull();
  });

  it('계좌 결제는 카드 없이 표시, 이상한 줄은 버림', () => {
    const { rows, dropped } = toScreenshotRows(
      [
        ...parseStatementText(DARK, '2026-12-28'),
        { month: 2, day: 30, place: '이상한날짜', amount: 100, cardText: '' },
      ],
      labels,
      '2026-12-28',
      [{ date: '2026-12-01', place: '쿠팡', category: '쇼핑' }],
    );
    expect(dropped).toBe(1);
    expect(rows.map((r) => [r.date, r.place, r.card, r.category, r.account])).toEqual([
      ['2026-12-25', '쿠팡', '현대', '쇼핑', false],
      ['2026-12-25', '예시철도', '국민', null, false],
      ['2026-12-25', '테스트클럽 성남', null, null, true],
    ]);
  });
});
