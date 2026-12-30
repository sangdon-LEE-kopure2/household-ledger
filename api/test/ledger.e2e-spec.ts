import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { defaultLabels, makeSampleData } from '@household-ledger/shared';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { setupApp } from '../src/setup-app.js';

const A = { 'x-dev-user': 'alice@example.com' };
const B = { 'x-dev-user': 'bob@example.com' };

const tx = {
  date: '2026-12-18',
  place: '테스트상점',
  amount: 12000,
  card: '국민',
  category: '식비',
  content: '점심',
};
const inst = {
  purchaseDate: '2026-11-19',
  place: '테스트몰',
  monthlyAmount: 50000,
  months: 3,
  card: '삼성',
  category: '쇼핑',
  content: '',
};
const fixed = {
  day: 25,
  place: '테스트통신',
  amount: 33000,
  method: '롯데',
  content: '휴대폰비',
  startPeriod: '2026-12',
};

describe('가계부 API (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    // 안전장치: 테스트는 users 테이블을 비운다. DB 이름에 test가 없으면 실행하지 않는다.
    if (!/test/i.test(new URL(process.env.DATABASE_URL ?? 'x://x/x').pathname)) {
      throw new Error('e2e는 이름에 "test"가 들어간 테스트 전용 DB에서만 돌려요 (.env.test 확인).');
    }
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    setupApp(app);
    await app.init();
    await app.get(PrismaService).db.$executeRawUnsafe('TRUNCATE TABLE users CASCADE');
    http = request(app.getHttpServer());
  });

  afterAll(async () => {
    await app.close();
  });

  it('헬스 체크는 인증 없이 열림', async () => {
    await http.get('/health').expect(200, { ok: true });
  });

  it('인증 정보 없으면 401', async () => {
    await http.get('/transactions').expect(401);
    await http.get('/me').expect(401);
  });

  describe('사용자별 데이터 분리', () => {
    const ids: Record<string, string> = {};

    beforeAll(async () => {
      ids.tx = (await http.post('/transactions').set(A).send(tx).expect(201)).body.id;
      ids.inst = (await http.post('/installments').set(A).send(inst).expect(201)).body.id;
      ids.fixed = (await http.post('/fixed-expenses').set(A).send(fixed).expect(201)).body.id;
    });

    it('A는 자기 데이터를 본다', async () => {
      const res = await http.get('/transactions').set(A).expect(200);
      expect(res.body).toHaveLength(1);
      expect(res.body[0]).toMatchObject(tx);
      expect((await http.get('/installments').set(A)).body).toHaveLength(1);
      expect((await http.get('/fixed-expenses').set(A)).body).toHaveLength(1);
    });

    it('B에게는 A의 데이터가 안 보인다', async () => {
      expect((await http.get('/transactions').set(B).expect(200)).body).toEqual([]);
      expect((await http.get('/installments').set(B).expect(200)).body).toEqual([]);
      expect((await http.get('/fixed-expenses').set(B).expect(200)).body).toEqual([]);
    });

    it('B는 A의 데이터를 수정·삭제할 수 없다 (404)', async () => {
      await http.patch(`/transactions/${ids.tx}`).set(B).send({ amount: 1 }).expect(404);
      await http.delete(`/transactions/${ids.tx}`).set(B).expect(404);
      await http.patch(`/installments/${ids.inst}`).set(B).send({ months: 2 }).expect(404);
      await http.delete(`/installments/${ids.inst}`).set(B).expect(404);
      await http.patch(`/fixed-expenses/${ids.fixed}`).set(B).send({ amount: 1 }).expect(404);
      await http.delete(`/fixed-expenses/${ids.fixed}`).set(B).expect(404);

      const still = (await http.get('/transactions').set(A)).body;
      expect(still[0].amount).toBe(12000);
    });

    it('본문에 userId를 넣어도 무시·거부된다', async () => {
      await http
        .post('/transactions')
        .set(B)
        .send({ ...tx, userId: ids.tx })
        .expect(400);
    });

    it('A는 모든 칸을 수정할 수 있다', async () => {
      const patch = {
        date: '2026-12-19',
        place: '수정상점',
        amount: 7000,
        card: '롯데',
        category: '쇼핑',
        content: '바뀐 내용',
        prepaid: true,
      };
      const res = await http.patch(`/transactions/${ids.tx}`).set(A).send(patch).expect(200);
      expect(res.body).toMatchObject(patch);

      const f = await http
        .patch(`/fixed-expenses/${ids.fixed}`)
        .set(A)
        .send({ amountByPeriod: { '2026-12': 150000 }, endPeriod: '2027-03' })
        .expect(200);
      expect(f.body).toMatchObject({ amountByPeriod: { '2026-12': 150000 }, endPeriod: '2027-03' });
    });

    it('선결제: 할부·고정지출은 기간별로 켜고 끈다, 비고(note)는 더 이상 받지 않는다', async () => {
      const on = await http
        .patch(`/installments/${ids.inst}`)
        .set(A)
        .send({ prepaidPeriods: ['2026-12'] })
        .expect(200);
      expect(on.body.prepaidPeriods).toEqual(['2026-12']);
      const off = await http
        .patch(`/installments/${ids.inst}`)
        .set(A)
        .send({ prepaidPeriods: [] })
        .expect(200);
      expect(off.body.prepaidPeriods).toBeUndefined();

      const f = await http
        .patch(`/fixed-expenses/${ids.fixed}`)
        .set(A)
        .send({ prepaidPeriods: ['2026-12', '2027-01'] })
        .expect(200);
      expect(f.body.prepaidPeriods).toEqual(['2026-12', '2027-01']);

      await http
        .patch(`/fixed-expenses/${ids.fixed}`)
        .set(A)
        .send({ prepaidPeriods: ['2026/12'] })
        .expect(400);
      await http.patch(`/transactions/${ids.tx}`).set(A).send({ prepaid: 'yes' }).expect(400);
      await http.patch(`/transactions/${ids.tx}`).set(A).send({ note: '선결제' }).expect(400);
      // B는 A의 선결제를 바꿀 수 없다
      await http.patch(`/transactions/${ids.tx}`).set(B).send({ prepaid: false }).expect(404);
    });

    it('같은 날짜 안 순서(order): 저장되고, 잘못된 값은 400', async () => {
      const r = await http.patch(`/transactions/${ids.tx}`).set(A).send({ order: 3 }).expect(200);
      expect(r.body.order).toBe(3);
      const i = await http.patch(`/installments/${ids.inst}`).set(A).send({ order: 0 }).expect(200);
      expect(i.body.order).toBe(0);
      const f = await http.patch(`/fixed-expenses/${ids.fixed}`).set(A).send({ order: 1 }).expect(200);
      expect(f.body.order).toBe(1);
      const list = await http.get('/transactions').set(A).expect(200);
      expect(list.body.find((t: { id: string }) => t.id === ids.tx).order).toBe(3);
      await http.patch(`/transactions/${ids.tx}`).set(A).send({ order: -1 }).expect(400);
      await http.patch(`/transactions/${ids.tx}`).set(A).send({ order: 1.5 }).expect(400);
      await http.patch(`/transactions/${ids.tx}`).set(B).send({ order: 0 }).expect(404);
    });

    it('A는 삭제할 수 있다', async () => {
      await http.delete(`/installments/${ids.inst}`).set(A).expect(204);
      expect((await http.get('/installments').set(A)).body).toEqual([]);
    });
  });

  it('입력값 검사: 모르는 카드·카테고리, 잘못된 날짜, 모르는 칸은 400', async () => {
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, card: '없는카드' })
      .expect(400);
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, category: '없음' })
      .expect(400);
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, date: '2026/12/18' })
      .expect(400);
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, amount: 0 })
      .expect(400);
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, hacker: true })
      .expect(400);
    await http.patch('/transactions/not-a-uuid').set(A).send({ amount: 1 }).expect(400);
  });

  it('기간 설정', async () => {
    const res = await http.patch('/me/settings').set(B).send({ startDay: 18, payDay: 1 }).expect(200);
    expect(res.body.period).toEqual({ startDay: 18, payDay: 1 });
    await http.patch('/me/settings').set(B).send({ startDay: 31 }).expect(400);
  });

  it('가져오기: 본인 계정에만, 두 번 넣어도 중복 없음', async () => {
    const file = makeSampleData();
    const first = await http.post('/import').set(B).send(file).expect(201);
    expect(first.body.added).toEqual({ transactions: 5, installments: 2, fixedExpenses: 3 });
    const second = await http.post('/import').set(B).send(file).expect(201);
    expect(second.body.added).toEqual({ transactions: 0, installments: 0, fixedExpenses: 0 });
    expect(second.body.skipped).toBe(10);
    // A 데이터에는 영향 없음
    expect((await http.get('/transactions').set(A)).body).toHaveLength(1);
  });

  it('가져오기: 예전 파일의 비고 "선결제"·"현금"은 선결제로, 다른 비고는 버린다', async () => {
    const O = { 'x-dev-user': 'oldfile@example.com' };
    const old = { ...tx, place: '옛파일' };
    const res = await http
      .post('/import')
      .set(O)
      .send({
        transactions: [
          { ...old, content: '1', note: '선결제' },
          { ...old, content: '2', note: '현금' },
          { ...old, content: '3', note: '메모' },
        ],
      })
      .expect(201);
    expect(res.body.added.transactions).toBe(3);
    const list = (await http.get('/transactions').set(O)).body as { content: string; prepaid?: boolean }[];
    expect(list.map((t) => [t.content, t.prepaid ?? false])).toEqual([
      ['1', true],
      ['2', true],
      ['3', false],
    ]);
    expect(list.every((t) => !('note' in t))).toBe(true);
  });

  describe('카드·카테고리 사용자별 관리', () => {
    const C = { 'x-dev-user': 'carol@example.com' };
    const D = { 'x-dev-user': 'dave@example.com' };
    const base = defaultLabels();

    it('처음에는 기본 목록', async () => {
      const me = await http.get('/me').set(C).expect(200);
      expect(me.body.labels).toEqual(base);
    });

    it('카드 추가 후 그 카드로 입력할 수 있고, 다른 사용자에게는 없다', async () => {
      const labels = { ...base, cards: [...base.cards, { name: '토스', color: '#3182f6' }] };
      const res = await http.put('/me/labels').set(C).send(labels).expect(200);
      expect(res.body.cards.at(-1)).toEqual({ name: '토스', color: '#3182f6' });
      await http
        .post('/transactions')
        .set(C)
        .send({ ...tx, card: '토스' })
        .expect(201);
      await http
        .post('/fixed-expenses')
        .set(C)
        .send({ ...fixed, method: '토스' })
        .expect(201);
      await http
        .post('/transactions')
        .set(D)
        .send({ ...tx, card: '토스' })
        .expect(400);
      expect((await http.get('/me').set(D)).body.labels).toEqual(base);
    });

    it('이름을 바꾸면 내역도 같이 바뀐다 (서로 바꾸기 포함, 본인 것만)', async () => {
      await http
        .post('/transactions')
        .set(D)
        .send({ ...tx, card: '국민', category: '식비' })
        .expect(201);
      const before = (await http.get('/me').set(C)).body.labels;
      // 국민 ↔ BC 서로 바꾸기, 토스 → 토스뱅크, 식비 → 밥값
      const cards = before.cards.map((c: { name: string; color: string }) =>
        c.name === '국민'
          ? { ...c, name: 'BC' }
          : c.name === 'BC'
            ? { ...c, name: '국민' }
            : c.name === '토스'
              ? { ...c, name: '토스뱅크' }
              : c,
      );
      const categories = before.categories.map((c: { name: string; color: string }) =>
        c.name === '식비' ? { ...c, name: '밥값' } : c,
      );
      await http
        .put('/me/labels')
        .set(C)
        .send({
          cards,
          categories,
          renames: { cards: { 국민: 'BC', BC: '국민', 토스: '토스뱅크' }, categories: { 식비: '밥값' } },
        })
        .expect(200);
      const list = (await http.get('/transactions').set(C)).body;
      expect(list.map((t: { card: string }) => t.card).sort()).toEqual(['토스뱅크']);
      expect(list[0].category).toBe('밥값');
      expect((await http.get('/fixed-expenses').set(C)).body[0].method).toBe('토스뱅크');
      // D의 내역은 그대로
      const d = (await http.get('/transactions').set(D)).body;
      expect(d[0]).toMatchObject({ card: '국민', category: '식비' });
    });

    it('쓰는 중인 항목을 빼면 409, 안 쓰는 항목은 지울 수 있다', async () => {
      const cur = (await http.get('/me').set(C)).body.labels;
      const without = (name: string) => cur.cards.filter((c: { name: string }) => c.name !== name);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: without('토스뱅크') })
        .expect(409);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: without('현대백화점') })
        .expect(200);
    });

    it('목록 검사: 겹치는 이름, 계좌이체 카드, 잘못된 색, 빈 목록은 400', async () => {
      const cur = (await http.get('/me').set(C)).body.labels;
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: [...cur.cards, cur.cards[0]] })
        .expect(400);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: [...cur.cards, { name: '계좌이체', color: '#000000' }] })
        .expect(400);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: [{ name: 'X', color: 'red' }] })
        .expect(400);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, categories: [] })
        .expect(400);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, renames: { cards: { 없는카드: '국민' } } })
        .expect(400);
    });

    it('카드별 이용기간 시작일 저장 (1~28, 카테고리에는 불가)', async () => {
      const cur = (await http.get('/me').set(C)).body.labels;
      const cards = cur.cards.map((c: { name: string }, i: number) => (i === 0 ? { ...c, startDay: 20 } : c));
      const res = await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards })
        .expect(200);
      expect(res.body.cards[0].startDay).toBe(20);
      expect(res.body.cards[1].startDay).toBeUndefined();
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, cards: cur.cards.map((c: object) => ({ ...c, startDay: 29 })) })
        .expect(400);
      await http
        .put('/me/labels')
        .set(C)
        .send({ ...cur, categories: cur.categories.map((c: object) => ({ ...c, startDay: 5 })) })
        .expect(400);
    });

    it('가져오기: 목록에 없는 카드·카테고리는 회색으로 추가', async () => {
      const E = { 'x-dev-user': 'erin@example.com' };
      const res = await http
        .post('/import')
        .set(E)
        .send([{ ...tx, card: '새카드', category: '새분류' }])
        .expect(201);
      expect(res.body.addedLabels).toEqual({ cards: ['새카드'], categories: ['새분류'] });
      const labels = (await http.get('/me').set(E)).body.labels;
      expect(labels.cards.at(-1)).toEqual({ name: '새카드', color: '#bdbdbd' });
      expect(labels.categories.at(-1)).toEqual({ name: '새분류', color: '#bdbdbd' });
    });
  });
});
