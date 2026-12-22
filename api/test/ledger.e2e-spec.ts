import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { makeSampleData } from '@household-ledger/shared';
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
  note: '',
};
const inst = {
  purchaseDate: '2026-11-19',
  place: '테스트몰',
  monthlyAmount: 50000,
  months: 3,
  card: '삼성',
  category: '쇼핑',
  content: '',
  note: '',
};
const fixed = {
  day: 25,
  place: '테스트통신',
  amount: 33000,
  method: '롯데',
  content: '휴대폰비',
  note: '',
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
        note: '비고',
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
});
