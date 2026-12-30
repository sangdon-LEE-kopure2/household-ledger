import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { inferDate, matchLabel, toScreenshotRows } from '@household-ledger/shared';
import { rowSchema } from './screenshot-reader.js';

describe('캡처 읽기 결과 정리 (shared/screenshotRows)', () => {
  it('년도: 기준 날짜로 정하고, 연말·연초를 넘나들면 앞뒤 해로', () => {
    expect(inferDate(12, 27, '2026-12-28')).toBe('2026-12-27');
    expect(inferDate(12, 30, '2027-01-03')).toBe('2026-12-30');
    expect(inferDate(1, 2, '2026-12-31')).toBe('2027-01-02');
    expect(inferDate(2, 30, '2026-12-28')).toBeNull();
    expect(inferDate(13, 1, '2026-12-28')).toBeNull();
  });

  it('카드 이름 맞추기: 화면 글자 → 내 카드 하나일 때만', () => {
    const cards = ['국민', '현대', '삼성', '계좌이체'];
    expect(matchLabel('KB국민카드', cards)).toBe('국민');
    expect(matchLabel('현대카드 ZERO', cards)).toBe('현대');
    expect(matchLabel('토스뱅크', cards)).toBeNull();
    expect(matchLabel('', cards)).toBeNull();
    expect(matchLabel('삼성 현대', cards)).toBeNull(); // 둘 다 맞으면 모름
  });

  it('이상한 줄은 버리고, 목록에 없는 이름은 받지 않는다', () => {
    const labels = { cards: ['국민', '현대'], categories: ['식비', '쇼핑'] };
    const { rows, dropped } = toScreenshotRows(
      [
        {
          month: 12,
          day: 27,
          place: ' 테스트카페 ',
          amount: 4500,
          cardText: 'KB국민카드',
          card: null,
          category: '식비',
        },
        {
          month: 12,
          day: 26,
          place: '테스트몰',
          amount: 30000.4,
          cardText: '',
          card: '없는카드',
          category: '없는것',
        },
        { month: 12, day: 26, place: '', amount: 1000, cardText: '', card: null, category: null },
        { month: 12, day: 26, place: '환불', amount: -1000, cardText: '', card: null, category: null },
      ],
      labels,
      '2026-12-28',
    );
    expect(dropped).toBe(2);
    expect(rows).toMatchObject([
      {
        date: '2026-12-27',
        place: '테스트카페',
        amount: 4500,
        card: '국민',
        category: '식비',
        content: '',
        cardText: 'KB국민카드',
      },
      {
        date: '2026-12-26',
        place: '테스트몰',
        amount: 30000,
        card: null,
        category: null,
        content: '',
        cardText: '',
      },
    ]);
  });

  it('AI 출력 스키마가 API 형식으로 바뀐다 (내 목록만 고를 수 있게)', () => {
    const fmt = betaZodOutputFormat(rowSchema({ cards: ['국민'], categories: [] }));
    const json = JSON.stringify(fmt);
    expect(json).toContain('국민');
    expect(
      fmt.parse(
        JSON.stringify({
          rows: [{ month: 1, day: 2, place: 'a', amount: 1, cardText: '', card: '국민', category: null }],
        }),
      ).rows,
    ).toHaveLength(1);
  });
});
