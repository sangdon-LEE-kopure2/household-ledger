/**
 * 사용자별 데이터 분리 강제 장치.
 *
 * 사용자 데이터 모델(Transaction, Installment, FixedExpense)에 대한 모든 Prisma 호출을 검사해서
 * - 조회·수정·삭제: where.userId가 없으면 거부
 * - 생성: data.userId가 없으면 거부
 * - id 하나로만 찾는 연산(findUnique, update, delete, upsert)은 아예 금지 → updateMany/deleteMany + { id, userId } 사용
 * 서비스 코드에서 실수로 userId 조건을 빠뜨려도 쿼리가 DB에 닿기 전에 에러가 난다.
 */
export const USER_SCOPED_MODELS = new Set(['Transaction', 'Installment', 'FixedExpense']);

const WHERE_OPS = new Set([
  'findMany',
  'findFirst',
  'findFirstOrThrow',
  'count',
  'aggregate',
  'groupBy',
  'updateMany',
  'deleteMany',
]);
const FORBIDDEN_OPS = new Set([
  'findUnique',
  'findUniqueOrThrow',
  'update',
  'delete',
  'upsert',
  'updateManyAndReturn',
  'createManyAndReturn',
]);

export class UserScopeViolation extends Error {
  constructor(model: string, operation: string, reason: string) {
    super(`[user-scope] ${model}.${operation}: ${reason}`);
  }
}

const hasUserId = (obj: unknown): boolean =>
  !!obj &&
  typeof obj === 'object' &&
  typeof (obj as { userId?: unknown }).userId === 'string' &&
  (obj as { userId: string }).userId.length > 0;

export function assertUserScoped(model: string | undefined, operation: string, args: unknown): void {
  if (!model || !USER_SCOPED_MODELS.has(model)) return;
  const a = (args ?? {}) as { where?: unknown; data?: unknown };

  if (FORBIDDEN_OPS.has(operation)) {
    throw new UserScopeViolation(
      model,
      operation,
      '이 연산은 금지예요. { id, userId } 조건으로 *Many 연산을 쓰세요.',
    );
  }
  if (WHERE_OPS.has(operation)) {
    if (!hasUserId(a.where)) throw new UserScopeViolation(model, operation, 'where.userId가 없어요.');
    return;
  }
  if (operation === 'create') {
    if (!hasUserId(a.data)) throw new UserScopeViolation(model, operation, 'data.userId가 없어요.');
    return;
  }
  if (operation === 'createMany') {
    const rows = Array.isArray(a.data) ? a.data : [a.data];
    if (!rows.every(hasUserId))
      throw new UserScopeViolation(model, operation, '모든 행에 data.userId가 있어야 해요.');
    return;
  }
  throw new UserScopeViolation(model, operation, '검사 규칙이 없는 연산이에요.');
}
