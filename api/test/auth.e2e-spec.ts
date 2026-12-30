import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { LOGIN_LIMIT, SIGNUP_LIMIT } from '../src/auth/auth.controller.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { bearer, createTestApp, PASSWORD, signupAs } from './helpers.js';

const email = 'login@example.com';

describe('회원가입·로그인 (e2e)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  // 횟수 제한이 테스트끼리 섞이지 않게 매번 새 앱으로 시작한다
  beforeEach(async () => {
    app = await createTestApp();
    http = request(app.getHttpServer());
  });
  afterEach(() => app.close());

  const db = () => app.get(PrismaService).db;
  const login = (body: object) => http.post('/auth/login').send(body);

  it('가입 → 받은 토큰으로 /me, 이메일은 공백 제거·소문자, 해시는 argon2id', async () => {
    const res = await http
      .post('/auth/signup')
      .send({ email: '  Login@Example.COM ', password: PASSWORD })
      .expect(201);
    expect(res.body.user).toMatchObject({ email, name: 'login', isDemo: false });
    const me = await http.get('/me').set(bearer(res.body.accessToken)).expect(200);
    expect(me.body.email).toBe(email);

    const row = await db().user.findUnique({ where: { email } });
    expect(row!.passwordHash).toMatch(/^\$argon2id\$/);
    for (const body of [res.body, me.body]) {
      const text = JSON.stringify(body);
      expect(text).not.toMatch(/password|argon2/i);
      expect(text).not.toContain(PASSWORD);
    }
  });

  it('로그인: 대소문자·공백이 달라도 되고, 응답에 해시가 없고, 토큰은 7일', async () => {
    await signupAs(app, email);
    const res = await login({ email: ' LOGIN@example.com ', password: PASSWORD }).expect(200);
    expect(JSON.stringify(res.body)).not.toMatch(/password|argon2/i);
    const claims = app.get(JwtService).decode(res.body.accessToken);
    expect(Object.keys(claims).sort()).toEqual(['exp', 'iat', 'sub']);
    expect(claims.exp - claims.iat).toBe(7 * 24 * 60 * 60);
    await http.get('/me').set(bearer(res.body.accessToken)).expect(200);
  });

  it('틀린 비밀번호·없는 계정·비밀번호 없는 계정은 똑같은 401', async () => {
    await signupAs(app, email);
    await db().user.create({ data: { email: 'nohash@example.com', name: 'x' } });
    await db().user.create({ data: { email: 'empty@example.com', name: 'x', passwordHash: '' } });
    const bodies = [];
    for (const body of [
      { email, password: 'wrong-password' },
      { email: 'nobody@example.com', password: PASSWORD },
      { email: 'nohash@example.com', password: PASSWORD },
      { email: 'empty@example.com', password: PASSWORD },
    ]) {
      bodies.push((await login(body).expect(401)).body);
    }
    for (const b of bodies) expect(b).toEqual(bodies[0]);
  });

  it('입력 검사: 짧은 비밀번호, 이메일 형식, 모르는 칸은 400, 겹치는 이메일은 409', async () => {
    const signup = (body: object) => http.post('/auth/signup').send(body);
    await signup({ email, password: '123456789' }).expect(400);
    await signup({ email: 'not-an-email', password: PASSWORD }).expect(400);
    await signup({ email, password: PASSWORD, isDemo: true }).expect(400);
    await login({ email, password: PASSWORD, extra: 1 }).expect(400);
    await signupAs(app, email);
    await signup({ email: 'LOGIN@example.com', password: PASSWORD }).expect(409);
  });

  it('토큰이 없거나 위조·만료·변조됐거나 삭제된 계정이면 401', async () => {
    const good = (await signupAs(app, email)).Authorization.slice(7);
    const { sub } = app.get(JwtService).decode(good);
    const other = new JwtService({ secret: 'x'.repeat(48) });
    const [head, , sig] = good.split('.');
    const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
    const bad = {
      '다른 키로 서명': await other.signAsync({ sub }, { expiresIn: '1h' }),
      만료: await app.get(JwtService).signAsync({ sub }, { expiresIn: -10 }),
      '내용 변조': [head, b64({ sub, exp: 9999999999 }), sig].join('.'),
      'alg none': `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ sub, exp: 9999999999 })}.`,
      '토큰 아님': 'abc',
    };
    for (const [name, token] of Object.entries(bad)) {
      expect((await http.get('/me').set(bearer(token))).status, name).toBe(401);
    }
    await http.get('/me').expect(401);
    await http.get('/me').set({ 'x-dev-user': email }).expect(401);

    await http.get('/me').set(bearer(good)).expect(200);
    await db().user.delete({ where: { id: sub } });
    await http.get('/me').set(bearer(good)).expect(401);
  });

  it('횟수 제한: 로그인·회원가입을 너무 많이 하면 429', async () => {
    for (let i = 0; i < LOGIN_LIMIT.limit; i++)
      await login({ email, password: 'wrong-password' }).expect(401);
    const res = await login({ email, password: 'wrong-password' }).expect(429);
    expect(res.body.message).toContain('요청이 너무 많아요');

    for (let i = 0; i < SIGNUP_LIMIT.limit; i++) await http.post('/auth/signup').send({}).expect(400);
    await http.post('/auth/signup').send({ email, password: PASSWORD }).expect(429);
    // 다른 경로는 영향 없음
    await http.get('/health').expect(200, { ok: true });
  });
});
