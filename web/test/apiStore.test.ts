import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApi, saveErrorText } from '../src/api/client';
import { createApiStore } from '../src/storage/apiStore';

const respond = (status: number, body?: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })),
  );
const lastCall = () => {
  const [url, init] = vi.mocked(fetch).mock.lastCall!;
  return { url: String(url), init: init!, body: init!.body ? JSON.parse(String(init!.body)) : undefined };
};
afterEach(() => vi.unstubAllGlobals());

describe('apiStore', () => {
  it('화면에서 없앤 값은 빈 값으로 보내서 서버에서도 지운다', async () => {
    respond(200, {});
    const store = createApiStore(createApi('token-a', () => {}));
    await store.fixedExpenses.update({
      id: 'f1',
      day: 5,
      place: '테스트',
      amount: 0,
      method: '국민',
      content: '',
      startPeriod: '2026-12',
    });
    const { url, init, body } = lastCall();
    expect(url).toMatch(/\/fixed-expenses\/f1$/);
    expect(init.method).toBe('PATCH');
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token-a');
    expect(body).toMatchObject({ prepaidPeriods: [], endPeriod: null, amountByPeriod: {}, amount: 0 });
    expect(body).not.toHaveProperty('id');
  });

  it('삭제는 본문 없는 204를 받는다', async () => {
    respond(204);
    await createApiStore(createApi('t', () => {})).transactions.remove('x');
    expect(lastCall().init.method).toBe('DELETE');
  });

  it('403은 서버 문구를 그대로, 영어 문구는 한국어로 바꾼다', async () => {
    const api = createApi('t', () => {});
    respond(403, { message: '데모 계정은 읽기 전용이에요.' });
    expect(saveErrorText(await api.post('/x', {}).catch((e: unknown) => e))).toBe(
      '데모 계정은 읽기 전용이에요.',
    );
    respond(400, { message: ['place must be shorter than or equal to 100 characters'] });
    expect(((await api.post('/x', {}).catch((e: unknown) => e)) as ApiError).message).toMatch(/^[^a-z]+$/i);
  });

  it('401이면 로그인 화면으로 보내는 함수를 부른다', async () => {
    const onUnauthorized = vi.fn();
    respond(401, { message: '로그인이 필요해요.' });
    await expect(createApi('t', onUnauthorized).get('/me')).rejects.toThrow('로그인이 필요해요.');
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
});
