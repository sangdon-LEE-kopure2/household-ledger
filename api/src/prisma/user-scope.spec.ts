import { assertUserScoped, UserScopeViolation } from './user-scope.js';

describe('assertUserScoped (사용자 조건 강제)', () => {
  it('userId 조건이 있으면 통과', () => {
    expect(() => assertUserScoped('Transaction', 'findMany', { where: { userId: 'u1' } })).not.toThrow();
    expect(() =>
      assertUserScoped('Installment', 'updateMany', { where: { id: 'x', userId: 'u1' }, data: {} }),
    ).not.toThrow();
    expect(() => assertUserScoped('FixedExpense', 'create', { data: { userId: 'u1' } })).not.toThrow();
    expect(() =>
      assertUserScoped('Transaction', 'createMany', { data: [{ userId: 'u1' }, { userId: 'u1' }] }),
    ).not.toThrow();
  });

  it('userId 조건이 빠지면 거부', () => {
    expect(() => assertUserScoped('Transaction', 'findMany', {})).toThrow(UserScopeViolation);
    expect(() => assertUserScoped('Transaction', 'findFirst', { where: { id: 'x' } })).toThrow(
      UserScopeViolation,
    );
    expect(() => assertUserScoped('Installment', 'deleteMany', { where: { id: 'x' } })).toThrow(
      UserScopeViolation,
    );
    expect(() => assertUserScoped('FixedExpense', 'create', { data: {} })).toThrow(UserScopeViolation);
    expect(() => assertUserScoped('Transaction', 'createMany', { data: [{ userId: 'u1' }, {}] })).toThrow(
      UserScopeViolation,
    );
    expect(() => assertUserScoped('Transaction', 'count', { where: { userId: '' } })).toThrow(
      UserScopeViolation,
    );
  });

  it('id 하나로만 찾는 연산은 금지', () => {
    for (const op of ['findUnique', 'update', 'delete', 'upsert']) {
      expect(() => assertUserScoped('Transaction', op, { where: { id: 'x', userId: 'u1' } })).toThrow(
        UserScopeViolation,
      );
    }
  });

  it('사용자 테이블은 검사 대상이 아님', () => {
    expect(() => assertUserScoped('User', 'findUnique', { where: { id: 'u1' } })).not.toThrow();
  });
});
