import { describe, expect, it } from 'vitest';
import { compareDateOrder, moveWithinGroup, neighborInGroup, parseLedgerFile } from '../src/index.js';

type T = { id: string; date: string; order?: number };
const sort = (xs: T[]) =>
  [...xs].sort(
    compareDateOrder(
      (t) => t.date,
      (t) => t.order,
    ),
  );
const day = (t: T) => t.date;

describe('같은 날짜 안 순서', () => {
  const xs: T[] = [
    { id: 'c', date: '2026-12-02' },
    { id: 'a1', date: '2026-12-01' },
    { id: 'a2', date: '2026-12-01' },
    { id: 'a3', date: '2026-12-01', order: 0 },
  ];

  it('날짜순, 같은 날은 order 있는 것 먼저, 없으면 입력 순서', () => {
    expect(sort(xs).map((t) => t.id)).toEqual(['a3', 'a1', 'a2', 'c']);
  });

  it('아래로·위로 옮기면 그 자리로 가고, 바뀐 것만 돌려준다', () => {
    const s = sort(xs); // a3 a1 a2 c
    const down = moveWithinGroup(s, day, 'a3', 'a2');
    expect(down.map((t) => [t.id, t.order])).toEqual([
      ['a1', 0],
      ['a2', 1],
      ['a3', 2],
    ]);
    const merged = s.map((t) => down.find((d) => d.id === t.id) ?? t);
    expect(sort(merged).map((t) => t.id)).toEqual(['a1', 'a2', 'a3', 'c']);
    const up = moveWithinGroup(sort(merged), day, 'a3', 'a1');
    expect(sort(merged.map((t) => up.find((d) => d.id === t.id) ?? t)).map((t) => t.id)).toEqual([
      'a3',
      'a1',
      'a2',
      'c',
    ]);
  });

  it('다른 날짜로는 못 옮긴다', () => {
    expect(moveWithinGroup(sort(xs), day, 'a1', 'c')).toEqual([]);
  });

  it('키보드용 이웃: 같은 날짜 안에서만', () => {
    const s = sort(xs);
    expect(neighborInGroup(s, day, 'a1', -1)).toBe('a3');
    expect(neighborInGroup(s, day, 'a2', 1)).toBeNull();
  });

  it('파일 가져오기·내보내기에 순서가 남는다', () => {
    const { data } = parseLedgerFile(
      JSON.stringify({
        transactions: [
          {
            date: '2026-12-01',
            place: 'x',
            amount: 1,
            card: '국민',
            category: '식비',
            content: '',
            order: 2,
          },
        ],
      }),
    );
    expect(data.transactions[0].order).toBe(2);
  });
});
