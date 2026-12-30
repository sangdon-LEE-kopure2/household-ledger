import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { FixedExpensesService } from '../src/fixed-expenses/fixed-expenses.service.js';
import { seedDemo } from '../src/demo-seed.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, PASSWORD, signupAs, type AuthHeader } from './helpers.js';

const tx = {
  date: '2026-12-18',
  place: '테스트상점',
  amount: 1000,
  card: '국민',
  category: '식비',
  content: '',
};

describe('가져오기 안전장치 (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let A: AuthHeader;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    A = await signupAs(app, 'import@example.com');
  });
  afterAll(() => app.close());

  const send = (body: string | object) => http.post('/import').set(A).send(body);
  const count = async () => (await http.get('/transactions').set(A).expect(200)).body.length;

  it('로그인이 필요하고, 파일에 적힌 userId는 무시한다', async () => {
    await http.post('/import').send([tx]).expect(401);
    const other = await signupAs(app, 'victim@example.com');
    const victimId = (await http.get('/me').set(other)).body.id;
    await send({ userId: victimId, transactions: [{ ...tx, place: '남의것', userId: victimId }] }).expect(
      201,
    );
    expect((await http.get('/transactions').set(other)).body).toEqual([]);
    expect(await count()).toBe(1);
  });

  it('범위를 벗어난 항목은 빼고 이유를 알려 준다', async () => {
    const res = await send([
      { ...tx, place: '정상' },
      { ...tx, place: '큰금액', amount: 3_000_000_000 },
      { ...tx, place: '없는날', date: '2026-02-30' },
      { ...tx, place: '긴내용', content: 'x'.repeat(201) },
    ]).expect(201);
    expect(res.body.added.transactions).toBe(1);
    expect(res.body.errors).toHaveLength(3);
  });

  it('크기 제한: 5000건 넘으면 400, 2MB 넘으면 413', async () => {
    await send(Array.from({ length: 5001 }, (_, i) => ({ ...tx, content: String(i) }))).expect(400);
    await send([{ ...tx, content: 'x'.repeat(2_100_000) }]).expect(413);
    // 다른 경로는 100KB
    await http
      .post('/transactions')
      .set(A)
      .send({ ...tx, content: 'x'.repeat(110_000) })
      .expect(413);
  });

  it('도중에 실패하면 내역도 카드 목록도 그대로다', async () => {
    const before = await count();
    const labels = (await http.get('/me').set(A)).body.labels;
    const spy = vi
      .spyOn(app.get(FixedExpensesService), 'createMany')
      .mockRejectedValueOnce(new Error('일부러 낸 오류'));
    await send([{ ...tx, place: '되돌릴것', card: '새카드' }]).expect(500);
    spy.mockRestore();
    expect(await count()).toBe(before);
    expect((await http.get('/me').set(A)).body.labels).toEqual(labels);
  });

  it('같은 파일을 동시에 보내도 한 번만 들어간다', async () => {
    const before = await count();
    const file = [{ ...tx, place: '동시에' }];
    await Promise.all([send(file).expect(201), send(file).expect(201), send(file).expect(201)]);
    expect(await count()).toBe(before + 1);
  });
});

describe('데모 시드 (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const email = process.env.DEMO_EMAIL!;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
  });
  afterAll(() => app.close());

  const db = () => app.get(PrismaService).db;

  it('두 번 실행해도 계정 1개·샘플 데이터 한 벌이고, 그 비밀번호로 로그인된다', async () => {
    await seedDemo(db(), { email, password: PASSWORD });
    const n = await seedDemo(db(), { email: ` ${email.toUpperCase()} `, password: PASSWORD });
    expect(await db().user.count()).toBe(1);
    const res = await http.post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    expect(res.body.user.isDemo).toBe(true);
    const H = { Authorization: `Bearer ${res.body.accessToken}` };
    expect((await http.get('/transactions').set(H)).body).toHaveLength(n.transactions);
    expect((await http.get('/installments').set(H)).body).toHaveLength(n.installments);
    expect((await http.get('/fixed-expenses').set(H)).body).toHaveLength(n.fixedExpenses);
  });

  it('비밀번호가 없거나 짧으면, 또는 데모가 아닌 계정이면 거부한다', async () => {
    await expect(seedDemo(db(), { email, password: undefined })).rejects.toThrow('DEMO_PASSWORD');
    await expect(seedDemo(db(), { email, password: 'short' })).rejects.toThrow('DEMO_PASSWORD');
    const real = await signupAs(app, 'real@example.com');
    await http.post('/transactions').set(real).send(tx).expect(201);
    await expect(seedDemo(db(), { email: 'real@example.com', password: PASSWORD })).rejects.toThrow(
      '데모가 아닌',
    );
    expect((await http.get('/transactions').set(real)).body).toHaveLength(1);
  });
});
