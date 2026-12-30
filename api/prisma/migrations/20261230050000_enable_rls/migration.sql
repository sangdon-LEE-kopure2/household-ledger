-- RLS(행 단위 보안)를 켜고 정책은 일부러 만들지 않는다.
--
-- 왜 켜나: Supabase의 Data API(anon, authenticated 역할)로 이 테이블들이 열리는 일을 막는 이중 안전장치.
--   Data API는 꺼 두었지만, 나중에 실수로 켜져도 정책이 없으면 한 줄도 읽거나 쓸 수 없다.
-- 왜 앱에는 영향이 없나: API 서버(Prisma)는 이 테이블들의 소유자(postgres)로 접속하고,
--   Postgres는 테이블 소유자에게 RLS를 적용하지 않는다.
--   그래서 FORCE ROW LEVEL SECURITY는 쓰지 않는다 (쓰면 소유자에게도 적용될 수 있다).
-- 사용자별 데이터 분리는 RLS가 아니라 API의 userId 조건(src/prisma/user-scope.ts)이 맡는다.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "installments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "fixed_expenses" ENABLE ROW LEVEL SECURITY;
