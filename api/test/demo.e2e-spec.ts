// 데모 계정(DEMO_EMAIL)은 조회만 되고 모든 쓰기가 403인지 확인한다
import type { INestApplication } from '@nestjs/common';
import { DEFAULT_CARDS, DEFAULT_CATEGORIES } from '@household-ledger/shared';
import request from 'supertest';
import { DEMO_READ_ONLY } from '../src/auth/demo-policy.js';
import { seedDemo } from '../src/demo-seed.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { bearer, createTestApp, PASSWORD, signupAs, type AuthHeader } from './helpers.js';

const email = process.env.DEMO_EMAIL!;
const base = { place: '테스트상점', content: '' };
const BODIES = {
  '/transactions': { ...base, date: '2026-12-18', amount: 1000, card: '국민', category: '식비' },
  '/installments': {
    ...base,
    purchaseDate: '2026-12-18',
    monthlyAmount: 1000,
    months: 3,
    card: '국민',
    category: '식비',
  },
  '/fixed-expenses': { ...base, day: 5, amount: 1000, method: '국민', startPeriod: '2026-12' },
};
const PATHS = Object.keys(BODIES) as (keyof typeof BODIES)[];
const LABELS = { cards: DEFAULT_CARDS, categories: DEFAULT_CATEGORIES };

describe('데모 계정 읽기 전용 (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let demo: AuthHeader;

  beforeAll(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
    await seedDemo(app.get(PrismaService).db, { email, password: PASSWORD });
    const res = await http.post('/auth/login').send({ email, password: PASSWORD }).expect(200);
    demo = bearer(res.body.accessToken);
  });
  afterAll(() => app.close());

  /** 계정에서 조회할 수 있는 것 전부 */
  const readAll = async (who: AuthHeader) => {
    const out = [];
    for (const path of ['/me', ...PATHS]) out.push((await http.get(path).set(who).expect(200)).body);
    return out;
  };

  it('조회는 200이고 /me에 isDemo: true', async () => {
    const [me, ...lists] = await readAll(demo);
    expect(me).toMatchObject({ email, isDemo: true });
    for (const list of lists) expect(list.length).toBeGreaterThan(0);
  });

  it('쓰기는 모두 403과 안내 문구, 데이터는 그대로', async () => {
    const before = await readAll(demo);
    const calls: [string, request.Test][] = [
      ['설정', http.patch('/me/settings').send({ startDay: 18 })],
      ['목록', http.put('/me/labels').send(LABELS)],
      ['가져오기', http.post('/import').send([BODIES['/transactions']])],
      ['AI', http.post('/ai/read-screenshot').send({})],
    ];
    for (const path of PATHS) {
      const { id } = (await http.get(path).set(demo)).body[0];
      calls.push(
        [`생성 ${path}`, http.post(path).send(BODIES[path])],
        [`수정 ${path}`, http.patch(`${path}/${id}`).send(BODIES[path])],
        [`삭제 ${path}`, http.delete(`${path}/${id}`)],
      );
    }
    for (const [name, call] of calls) {
      const res = await call.set(demo);
      expect(res.status, name).toBe(403);
      expect(res.body.message, name).toBe(DEMO_READ_ONLY);
    }
    expect(await readAll(demo)).toEqual(before);
  });

  it('일반 계정은 쓰기가 그대로 되고 isDemo: false', async () => {
    const user = await signupAs(app, 'normal@example.com');
    expect((await http.get('/me').set(user)).body.isDemo).toBe(false);
    for (const path of PATHS) {
      const { id } = (await http.post(path).set(user).send(BODIES[path]).expect(201)).body;
      await http.patch(`${path}/${id}`).set(user).send(BODIES[path]).expect(200);
      expect((await http.delete(`${path}/${id}`).set(user)).status, path).toBeLessThan(300);
    }
    await http.patch('/me/settings').set(user).send({ startDay: 18 }).expect(200);
    await http.put('/me/labels').set(user).send(LABELS).expect(200);
    await http.post('/import').set(user).send([BODIES['/transactions']]).expect(201);
  });

  it('읽기 전용이어도 시드는 다시 실행된다', async () => {
    const n = await seedDemo(app.get(PrismaService).db, { email, password: PASSWORD });
    expect((await http.get('/transactions').set(demo)).body).toHaveLength(n.transactions);
  });
});
