import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { ScreenshotRawRow } from '@household-ledger/shared';
import { SCREENSHOT_READER, ReaderError, type ScreenshotReader } from '../src/ai/screenshot-reader.js';
import { createTestApp, signupAs, type AuthHeader } from './helpers.js';

// 진짜 AI는 부르지 않는다 (비용·키 없음). 가짜 reader로 서버 쪽 흐름만 검사
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const fakeRows: ScreenshotRawRow[] = [
  {
    month: 12,
    day: 27,
    place: '테스트카페',
    amount: 4500,
    cardText: 'KB국민카드',
    card: null,
    category: '식비',
  },
  {
    month: 12,
    day: 26,
    place: '테스트마트',
    amount: 32000,
    cardText: '현대카드',
    card: '현대',
    category: null,
  },
  { month: 2, day: 31, place: '이상한날짜', amount: 100, cardText: '', card: null, category: null },
];

describe('POST /ai/read-screenshot', () => {
  let app: INestApplication;
  let U: AuthHeader;
  const calls: { images: number; labels: { cards: string[] }; today: string }[] = [];
  let next: 'ok' | 'refuse' = 'ok';
  const reader: ScreenshotReader = {
    async read(images, labels, today) {
      calls.push({ images: images.length, labels, today });
      if (next === 'refuse') throw new ReaderError('이 캡처는 읽을 수 없어요.', 422);
      return fakeRows;
    },
  };

  beforeAll(async () => {
    app = await createTestApp({ aiEnabled: true, aiDailyLimit: 3 }, (b) =>
      b.overrideProvider(SCREENSHOT_READER).useValue(reader),
    );
    U = await signupAs(app, 'ai-user@example.com');
  });
  afterAll(() => app.close());

  it('내 카드 목록으로 읽고, 미리보기 줄만 돌려준다 (저장 안 함)', async () => {
    const res = await request(app.getHttpServer())
      .post('/ai/read-screenshot')
      .set(U)
      .send({ images: [{ mediaType: 'image/png', data: PNG }], today: '2026-12-28' })
      .expect(200);
    expect(res.body.dropped).toBe(1);
    expect(res.body.rows).toMatchObject([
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
        place: '테스트마트',
        amount: 32000,
        card: '현대',
        category: null,
        content: '',
        cardText: '현대카드',
      },
    ]);
    expect(calls[0].labels.cards).toContain('국민');
    expect(calls[0].today).toBe('2026-12-28');
    const tx = await request(app.getHttpServer()).get('/transactions').set(U).expect(200);
    expect(tx.body).toHaveLength(0);
  });

  it('입력 검사: 이미지 없음·형식 틀림·너무 많음', async () => {
    const post = (body: object) => request(app.getHttpServer()).post('/ai/read-screenshot').set(U).send(body);
    await post({ images: [] }).expect(400);
    await post({ images: [{ mediaType: 'image/gif', data: PNG }] }).expect(400);
    await post({ images: [{ mediaType: 'image/png', data: '<script>' }] }).expect(400);
    await post({ images: Array(6).fill({ mediaType: 'image/png', data: PNG }) }).expect(400);
  });

  it('큰 이미지(수 MB)도 받는다', async () => {
    const big = 'A'.repeat(3_000_000);
    await request(app.getHttpServer())
      .post('/ai/read-screenshot')
      .set(U)
      .send({ images: [{ mediaType: 'image/jpeg', data: big }] })
      .expect(200);
  });

  it('AI가 못 읽으면 그 이유를 알려 주고, 하루 한도를 넘으면 429', async () => {
    next = 'refuse';
    const r = await request(app.getHttpServer())
      .post('/ai/read-screenshot')
      .set(U)
      .send({ images: [{ mediaType: 'image/png', data: PNG }] })
      .expect(422);
    expect(r.body.message).toContain('읽을 수 없어요');
    const r2 = await request(app.getHttpServer())
      .post('/ai/read-screenshot')
      .set(U)
      .send({ images: [{ mediaType: 'image/png', data: PNG }] })
      .expect(429);
    expect(r2.body.message).toContain('3번');
  });

  it('로그인 없이는 못 쓴다', async () => {
    await request(app.getHttpServer())
      .post('/ai/read-screenshot')
      .send({ images: [{ mediaType: 'image/png', data: PNG }] })
      .expect(401);
  });
});

describe('AI 보관 상태 (기본값)', () => {
  let app: INestApplication;
  afterEach(() => app.close());
  const body = { images: [{ mediaType: 'image/png', data: PNG }] };

  it('AI_ENABLED가 없으면 키가 없어도 서버가 뜨고, 경로는 404', async () => {
    app = await createTestApp({ anthropicApiKey: null });
    const U = await signupAs(app, 'ai-off@example.com');
    await request(app.getHttpServer()).get('/health').expect(200);
    await request(app.getHttpServer()).post('/ai/read-screenshot').set(U).send(body).expect(404);
  });

  it('켰는데 키가 없으면 서버는 뜨고 그 기능만 503', async () => {
    app = await createTestApp({ aiEnabled: true, anthropicApiKey: null });
    const U = await signupAs(app, 'ai-nokey@example.com');
    await request(app.getHttpServer()).get('/me').set(U).expect(200);
    await request(app.getHttpServer()).post('/ai/read-screenshot').set(U).send(body).expect(503);
  });
});
