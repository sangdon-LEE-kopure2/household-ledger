import { loadConfig } from './config.js';

const env = {
  DATABASE_URL: 'postgresql://u:p@localhost:5432/x',
  CORS_ORIGIN: 'http://localhost:5173',
  JWT_SECRET: 's'.repeat(32),
  DEMO_EMAIL: ' Demo@Test.example ',
};

describe('loadConfig', () => {
  it('JWT_SECRET이 없거나 비었거나 짧으면 시작하지 않는다', () => {
    expect(() => loadConfig({ ...env, JWT_SECRET: undefined })).toThrow('JWT_SECRET');
    expect(() => loadConfig({ ...env, JWT_SECRET: '   ' })).toThrow('JWT_SECRET');
    expect(() => loadConfig({ ...env, JWT_SECRET: 's'.repeat(31) })).toThrow('JWT_SECRET');
  });

  it('오류 문구에 값은 나오지 않는다', () => {
    expect(() => loadConfig({ ...env, JWT_SECRET: 'short-secret' })).toThrow(/^(?!.*short-secret)/);
  });

  it('JWT_EXPIRES_IN 기본값은 7d, 단위 없는 값은 거부', () => {
    expect(loadConfig(env).jwtExpiresIn).toBe('7d');
    expect(loadConfig({ ...env, JWT_EXPIRES_IN: '12h' }).jwtExpiresIn).toBe('12h');
    for (const v of ['3600', '0d', 'forever']) {
      expect(() => loadConfig({ ...env, JWT_EXPIRES_IN: v })).toThrow('JWT_EXPIRES_IN');
    }
  });

  it('DEMO_EMAIL이 없으면 시작하지 않고, 있으면 소문자로 맞춘다', () => {
    expect(() => loadConfig({ ...env, DEMO_EMAIL: ' ' })).toThrow('DEMO_EMAIL');
    expect(loadConfig(env).demoEmail).toBe('demo@test.example');
  });

  it('AI는 기본 꺼짐이고 키가 없어도 된다', () => {
    expect(loadConfig(env)).toMatchObject({ aiEnabled: false, anthropicApiKey: null });
  });
});
