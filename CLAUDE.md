# household-ledger — 개인 가계부 웹앱

개인 가계부 웹앱. 포트폴리오로 배포까지 한다. 아래 규칙은 이 프로젝트의 모든 작업에서 항상 지킨다.

## 기술 스택 (2026-12-21 확정)

| 영역 | 선택 | 비고 |
|---|---|---|
| 프론트엔드 | React + TypeScript + Vite, **Tailwind CSS 4 + shadcn/ui + Pretendard** | `web/` |
| 백엔드 | Node.js + **NestJS 12** (ESM, Express 단독 사용 안 함) | `api/`, 별도 API 서버로 배포 |
| DB | **Supabase PostgreSQL** | DB 용도로만. **Supabase Auth는 쓰지 않는다** |
| ORM | **Prisma 7** (adapter-pg) | 스키마 한 파일 + 마이그레이션 자동 생성, 타입 안전한 쿼리 |
| 로그인 | NestJS에서 **JWT** 발급·검증 | 비밀번호는 해시(argon2)로만 저장 |
| 배포 | 프론트 Vercel, API Render(또는 Railway), DB Supabase | |

- 한 저장소에서 프론트·백엔드를 나눠 관리한다 (npm workspaces, 2026-12-21 확정):
  - `web/` 프론트, `api/` NestJS (②단계에서 생성), `shared/` 둘이 같이 쓰는 카드·카테고리·타입·계산
  - `shared/`에는 React·NestJS에 의존하지 않는 순수 TypeScript만 둔다. 패키지 이름은 `@household-ledger/shared`.
- **사용자별 데이터 분리는 필수.** 모든 조회·수정·삭제 쿼리에 로그인한 사용자 id 조건이 들어가야 한다.
  - 컨트롤러는 사용자 id를 JWT에서만 꺼낸다 (요청 본문·쿼리의 userId는 믿지 않음).
  - 서비스 메서드는 첫 인자로 `userId`를 필수로 받고, DB 접근은 userId 조건을 항상 붙이는 저장소 계층을 거친다.
  - 수정·삭제는 `{ id, userId }` 조건으로 하고, 영향받은 행이 0이면 404.
  - 다른 사용자 데이터에 접근이 안 되는지 e2e 테스트로 확인한다.
  - 안전장치: `api/src/prisma/user-scope.ts`가 사용자 데이터 모델의 모든 Prisma 호출을 검사한다. where/data에 userId가 없거나 id만으로 찾는 연산(findUnique·update·delete·upsert)을 쓰면 DB에 닿기 전에 에러. 새 사용자 데이터 모델을 만들면 `USER_SCOPED_MODELS`에 꼭 추가한다.
- **DB 테이블은 RLS를 켜고 정책은 만들지 않는다** (2026-12-30, 마이그레이션 `20261230050000_enable_rls`).
  - 이유: Supabase Data API는 꺼 두었고 쓰지 않는다. 실수로 켜져도 정책이 없으면 anon·authenticated 역할은 아무 행도 못 본다.
  - 앱에 영향 없음: Prisma는 테이블 소유자(postgres)로 접속하고 Postgres는 소유자에게 RLS를 적용하지 않는다. 그래서 `FORCE ROW LEVEL SECURITY`는 쓰지 않는다.
  - 새 테이블을 만들면 그 마이그레이션에서 `ENABLE ROW LEVEL SECURITY`도 같이 켠다. 접속 계정을 소유자가 아닌 역할로 바꾸면 앱이 행을 못 보니 먼저 이 규칙을 다시 본다.
- **데모 계정 1개**를 둔다 (포트폴리오에서 바로 눌러볼 수 있게). **읽기 전용**이다 (2026-12-30 결정). 시드에는 샘플 데이터만 넣는다.
- **실제 가계부 데이터는 공개 저장소와 데모 계정에 절대 넣지 않는다.**
- **비밀값은 `.env`에만.** DB 접속 정보, JWT 시크릿, 키는 `.env`에 두고 `.gitignore`로 제외한다. 저장소에는 값 없는 `.env.example`만 올린다.
- **환경변수는 배포 기준으로 나눈다.**
  - web: `VITE_API_URL`
  - api: `DATABASE_URL`(Supabase 풀러), `DIRECT_URL`(마이그레이션용 직접 연결), `JWT_SECRET`(필수, 32자 이상), `JWT_EXPIRES_IN`(기본 7d), `CORS_ORIGIN`(Vercel 주소, 쉼표로 여러 개), `PORT`, `TRUST_PROXY_HOPS`(배포 때 앞단 프록시 수), `DEMO_EMAIL`(필수, 이 이메일의 계정이 읽기 전용), 시드용 `DEMO_PASSWORD`
- 배포 설정은 `render.yaml`(API), `web/vercel.json`(화면), 순서와 환경변수는 `docs/DEPLOY.md`. 배포는 마이그레이션을 자동 적용하지 않는다(빌드에서 `prisma:status`로 확인만 하고, 안 된 것이 있으면 배포 실패). Node는 22로 고정(`engines`).
- 진행 순서: **① 화면 개편 → ② NestJS API → ③ 로그인 → ④ 배포.** 단계마다 확인받고 넘어간다.

## 화면 디자인 (2026-12-22)

- 스타일은 **Tailwind CSS 4** 클래스로 컴포넌트 안에 쓴다. 전역 CSS(`web/src/styles/app.css`)에는 테마 변수(shadcn 색, 글꼴)만 둔다.
- 기본 부품은 **shadcn/ui**(`web/src/components/ui/`: button, input, card, tabs, table, label, separator). 새 부품이 필요하면 shadcn 공식 코드를 같은 폴더에 추가한다 (`components.json` 설정, 경로 별칭 `@/`).
- 글꼴은 **Pretendard** (npm `pretendard`, 가변 글꼴 dynamic subset).
- 카드·카테고리 배지는 shadcn Badge가 아니라 사용자 색을 쓰는 자체 `Badge.tsx`를 쓴다.
- 목록 표 공통 클래스는 `web/src/lib/ui.ts`. 휴대폰(640px 미만)에서는 표가 카드 모양으로 바뀐다.
- `entry-table`, `edit-button`, `label-list` 같은 옛 클래스 이름은 화면 테스트가 찾는 표식이라 지우지 않는다.
- 디자인 점검·다듬기는 **Impeccable** 스킬(`.claude/skills/impeccable`, 원본 github.com/pbakaus/impeccable, Apache 2.0)을 쓴다. 이 화면은 작업용 도구(Operate)라 화려함보다 정확함·일관성을 우선한다. 글자 대비는 WCAG AA(본문 4.5:1) 이상, 목록의 수정·삭제 버튼은 평소엔 회색이고 마우스를 올리면 색이 드러난다.

## 핵심 원칙

- **UI 언어는 한국어.** 버튼, 라벨, 안내 문구, 오류 메시지 모두 한국어로 쓴다.
- **키보드 중심 입력이 최우선.** 주 용도는 매일 아침 전날 카드 사용분을 빠르게 입력하는 것이다.
  - 마우스 없이 입력부터 저장까지 끝낼 수 있어야 한다 (Tab/Enter/화살표/단축키).
  - 입력 칸 순서: 날짜 / 사용처 / 금액 / 카드 / 카테고리 / 내용. 필수는 날짜·사용처·금액·카드·카테고리. (비고 칸은 2026-12-23에 없앴다)
  - 페이지를 열면 바로 사용처 칸에 포커스. 날짜 기본값은 "어제".
  - 필수 칸에서 Enter는 다음 칸, 내용 칸에서 Enter는 저장. Ctrl+Enter는 어디서나 저장.
- **선결제.** 일시불·할부·고정지출 목록의 줄 맨 앞 체크박스. 체크한 줄은 모든 합계(일시불·할부·고정지출, 카드 합계, 총합, 카드별·카테고리별, 고정지출 소계)에서 빠지고, 총합 아래에 "선결제 ○원 제외"가 나온다. 결제일 전에 미리 낸 돈이나 현금을 빼고 남은 금액을 보기 위한 것 (예전 시트의 `SUMIF(비고,"",금액)`).
  - 일시불은 `prepaid`, 할부·고정지출은 `prepaidPeriods`(YYYY-MM 목록)라서 그 기간 결제분만 빠진다.
  - 예전 데이터·파일의 비고는 버리되, 일시불 비고가 "선결제"·"현금"이면 선결제로 바꾼다 (localStorage는 읽을 때, API는 마이그레이션, 가져오기는 parseLedgerFile).
  - 카드·카테고리는 번호나 이름 일부를 입력하고 Enter로 고른다 (선택지는 그 칸에 커서가 있을 때만 표시).
  - 저장하면 날짜만 남기고 폼을 초기화하고 사용처 칸으로 돌아가 연속 입력.
  - 금액은 천 단위 콤마로 표시.
  - 저장한 내역은 모든 칸을 고칠 수 있다. 목록의 "수정"을 누르면 위 입력 폼이 수정 모드가 되고(같은 키보드 흐름), Enter/Ctrl+Enter로 저장(버튼 이름은 "수정"), Esc로 취소.
- **실데이터는 코드와 git에 절대 넣지 않는다.** 실제 거래 내역은 사용자가 로그인한 뒤 앱에서 입력하거나 JSON 가져오기로만 넣는다.
  - 소스 코드, 테스트, 시드, 커밋, PR, 스크린샷에는 샘플 데이터만 쓴다.
  - 실데이터 JSON 파일은 `private/` 폴더나 `*.ledger.json` 이름으로만 둔다 (둘 다 .gitignore 됨).
- **실데이터는 로그인 계정별로 관리한다** (2026-12-30, 화면을 API에 연결). 예전 "사용자(프로필)"는 없앴다.
  - 화면 코드는 `web/src/storage/`의 `LedgerStore`(구현은 `apiStore`)만 쓰고 fetch나 localStorage를 직접 만지지 않는다. HTTP는 `web/src/api/client.ts` 한 곳.
  - 폼 저장은 서버가 저장한 뒤에 칸을 비운다(실패하면 입력값이 남음). 선결제 체크·삭제·순서는 화면을 먼저 바꾸고 실패하면 되돌린다. 규칙과 테스트는 `web/src/storage/ledgerSync.ts`, `web/test/`.
  - 수정(PATCH)은 보낸 칸만 바뀌므로, 없앤 값(선결제 해제, 해지 취소 등)은 `apiStore`가 빈 값으로 채워 보낸다.
  - 데모 계정(`isDemo`)이면 입력·수정·삭제·설정·가져오기를 끄고 안내를 보인다. 바꾸는 버튼을 새로 만들면 `readOnly`도 같이 처리한다. 403이 오면 서버 문구를 그대로 보여 준다.
- **로그인 토큰 보관: localStorage + `Authorization: Bearer`** (2026-12-30, 사용자 결정).
  - 장점: 화면(Vercel)과 API(Render)의 도메인이 달라도 단순하고, 쿠키가 아니라서 CSRF 걱정이 없다.
  - 단점: 화면에 악성 스크립트가 들어오면(XSS) 토큰을 읽어 갈 수 있고, 로그아웃해도 이미 새어 나간 토큰은 만료(기본 7일)까지 쓸 수 있다. 그래서 `dangerouslySetInnerHTML`과 외부 스크립트를 쓰지 않는다. 위험을 더 줄이려면 만료를 짧게 하거나 httpOnly 쿠키로 바꾼다.
  - 앱을 열 때 `GET /me`로 확인한다. 401이면 토큰을 지우고 로그인 화면으로, 서버에 못 닿은 것뿐이면 토큰을 두고 "다시 시도".
- **예전 브라우저 데이터**(`household-ledger:v3:*`)는 `web/src/storage/browserData.ts`가 읽기만 한다. 계정이 비어 있을 때 가져올지 묻고, 누르기 전에는 아무것도 보내지 않으며, 옮긴 뒤에도 원본을 지우지 않는다. 데모 계정에는 묻지 않는다. 샘플뿐인 것도 묻지 않는다.
- 샘플 사용처는 "샘플/예시/테스트"가 들어간 이름으로 한다. 데모 비밀번호는 화면 코드나 `VITE_` 변수에 넣지 않는다 (로그인 화면에는 안내 문구만).
- 지출은 세 종류: **일시불 / 할부 / 고정지출**. 화면은 탭으로 나누고 Alt+1/2/3으로 바꾼다.
  - 할부: 구매일·월 결제액·개월 수만 저장. 구매일이 속한 기간이 1회차이고, 회차와 결제 후 잔액은 계산한다.
  - 고정지출: 한 번 등록하면 매 기간 나온다. 결제수단은 그 사용자의 카드 또는 계좌이체. 매달 금액이 다르면 그 기간 금액만 따로 저장(amountByPeriod). 지난 기간 기록이 남도록 삭제 대신 "해지"(endPeriod).
- **"기간"(가계부의 한 달)은 사용자별 설정.** 시작일(1~28)과 카드 결제일(표시용)을 사용자마다 저장한다. 시작일 18이면 12/18~1/17이 "2026-12" 기간 (`src/domain/period.ts`).
  - **카드마다 이용기간이 다를 수 있다** (예: 국민 18일~17일, 현대 20일~19일). 카드 목록에 카드별 시작일(`startDay`)을 두고, 없으면 기간 설정의 기본 시작일을 쓴다 (`cardPeriod`).
  - 일시불·할부 회차·카드 고정지출은 **그 카드의** 기간으로 계산한다. 같은 기간 키는 카드가 달라도 같은 결제 달이다.
  - 상단 기간 표시는 카드들 중 가장 이른 시작일 ~ 가장 늦은 끝날, 그 아래에 시작일별 카드와 기간을 작게 보여 준다 (`periodSpan`).
  - 계좌이체는 기본 시작일 기준 기간이 끝나는 달의 날짜로 나온다.
  - 카드 고정지출은 이용기간 안의 날짜, 계좌이체는 기간이 끝나는 달(결제하는 달)의 날짜로 나온다.
- 상단 합계는 사용자 시트와 같은 구성: 일시불, 카드 고정지출, 할부, 카드 합계, 계좌이체, 총합. 카드별은 일시불+할부+카드 고정지출, 카테고리별은 일시불+할부.

## 카드·카테고리 (사용자별 관리, 색상 배지로 표시)

- 카드와 카테고리 목록은 **사용자마다 따로** 관리한다. 상단 "카드·카테고리" 버튼: 추가(이름+색), 이름·색 바꾸기, 순서(↑↓, 순서 = 입력 칸 번호), 삭제.
  - 이름을 바꾸면 그 사용자가 이미 입력한 내역(일시불·할부·고정지출)의 이름도 같이 바뀐다.
  - 내역에서 쓰는 중인 항목은 지울 수 없다 (화면은 삭제 버튼 비활성, API는 409).
  - 카드 줄의 "일~" 칸 = 그 카드의 이용기간 시작일(1~28, 비우면 기본값). 카테고리에는 없다.
  - "계좌이체"는 카드 이름으로 쓸 수 없다 (고정지출 결제수단에 항상 있음). 이름은 20자까지, 목록은 1~50개.
  - 가져오기 파일에 목록에 없는 이름이 있으면 회색(`#bdbdbd`)으로 목록 끝에 추가한다.
  - 목록 검사 규칙은 `shared/src/constants/labels.ts` 한 곳에 두고 화면과 API가 같이 쓴다.
- 아래 표는 새 사용자가 처음 받는 **기본 목록**이다.

### 기본 카드

| 카드 | 색상 |
|---|---|
| 국민 | `#ffff00` |
| BC | `#e6b8af` |
| 현대 | `#00ff00` |
| 롯데 | `#bf9000` |
| 삼성 | `#a4c2f4` |
| 현대백화점 | `#93c47d` |

### 기본 카테고리

| 카테고리 | 색상 |
|---|---|
| 집·용품 | `#ffccff` |
| 차량유지비 | `#cfe2f3` |
| 장보기 | `#d9ead3` |
| 식비 | `#fff2cc` |
| 간식·커피 | `#e69138` |
| 회사지출 | `#e6b8af` |
| 술값 | `#3c78d8` |
| 쇼핑 | `#46bdc6` |
| 약·병원비 | `#34a853` |
| 여행 | `#fbbc04` |
| 기타 | `#bdbdbd` |
| 경조사비 | `#b4a7d6` |
| 키즈 활동 | `#ff00ff` |

- 카드와 카테고리는 화면 어디서든 그 사용자가 정한 색상의 **배지**로 표시한다. 목록에 없는 이름은 회색.
- 배지 글자색은 배경과 대비가 더 큰 쪽(검정/흰색)을 자동으로 고른다 (`src/components/Badge.tsx`).
- 기본 목록은 `shared/src/constants/cards.ts`, `categories.ts`에만 정의한다. 화면에서는 고정 상수 대신 사용자 목록(`labels`)을 넘겨받아 쓴다.

## 실행 (저장소 루트에서)

```
npm install          # web·shared·api 설치 (workspaces). 끝나면 shared를 자동 빌드(postinstall)
npm run dev          # web 개발 서버 (http://localhost:5173, API 서버도 켜져 있어야 로그인됨)
npm run build        # shared + web 빌드
npm run build:api    # shared + api 빌드 (prisma generate 포함)
npm run dev:api      # api 개발 서버 (api/.env 필요)
npm test -w @household-ledger/web      # web 테스트 (저장 실패 시 되돌리기 등)
npm run test:api     # api e2e (api/.env.test의 테스트 전용 DB 필요)
```

**Prisma 명령은 api 워크스페이스 스크립트로만 실행한다. 저장소 루트에서 `npx prisma`를 직접 치지 않는다.** (루트에서 `npx prisma init` 등을 하면 다른 버전(8)이 깔리고 루트에 필요 없는 파일이 생긴다. 2026-12-30에 실제로 있었던 일)

```
npm run prisma:status -w @household-ledger/api     # 적용 안 된 마이그레이션 확인 (읽기 전용)
npm run prisma:deploy -w @household-ledger/api     # 마이그레이션 적용 (사용자 확인 후에만)
npm run prisma:generate -w @household-ledger/api   # 클라이언트 생성
```

api 처음 준비: `api/.env.example`을 `api/.env`로 복사해 값 채우기 → `npm run prisma:deploy -w @household-ledger/api`(마이그레이션 적용) → `npm run build:api` → `npm run seed -w @household-ledger/api`(데모 계정, `DEMO_PASSWORD` 필요).
스키마를 바꿀 때: `api/prisma/schema.prisma` 수정 → `npm run prisma:migrate -w @household-ledger/api -- --name 설명`. **단, 실제 데이터가 든 Supabase DB에는 이 명령(migrate dev)을 쓰지 않는다**(DB를 비우자고 물을 수 있음). 개발용 DB에서 만들고, Supabase에는 `prisma:deploy`만 쓴다.
shared를 고친 뒤 api에서 쓰려면 `npm run build -w @household-ledger/shared` (web은 원본을 바로 씀).

## API (②③단계, `api/`)

- 인증: 모든 경로에 전역 가드(`src/auth/auth.guard.ts`). 열어 둘 곳만 `@Public()` (`/health`, `/auth/*`). `Authorization: Bearer <JWT>`만 받는다. 개발용 헤더(x-dev-user)와 AUTH_MODE는 2026-12-30에 없앴고 다시 만들지 않는다. 테스트도 실제 JWT를 발급해서 한다(`test/helpers.ts`의 `signupAs`).
  - 토큰에는 사용자 id(sub)만 넣는다. 가드가 매 요청 DB에서 계정이 있는지 확인한다(삭제된 계정은 401).
  - 비밀번호는 argon2id 해시만 저장, 10~128자. `password_hash`가 빈 계정은 로그인 거부. 이메일은 trim + 소문자.
  - 로그인 실패는 이유와 관계없이 같은 401. 없는 계정도 더미 해시로 계산해 시간을 맞춘다.
  - `JWT_SECRET`이 없거나 32자보다 짧으면 서버가 뜨지 않는다. 기본값을 만들지 않는다.
  - 횟수 제한(IP당): 로그인 1분 10번, 회원가입 10분 5번. 서버 메모리에 세므로 서버를 여러 대로 늘리면 공용 저장소가 필요하다.
  - 데모 계정은 **읽기 전용**. `src/auth/demo-policy.ts` 한 곳에서 GET·HEAD·OPTIONS가 아닌 요청을 모두 403으로 막는다. 새 쓰기 경로도 저절로 막히니 GET에서 데이터를 바꾸지 않는다.
  - 데모 판별은 `DEMO_EMAIL`과 이메일이 같은지로만 한다(코드에 이메일을 적지 않음). 없으면 서버가 뜨지 않는다. `GET /me`의 `isDemo`를 화면이 쓴다. DB의 `is_demo`는 시드 안전장치용. 시드는 API를 거치지 않아 영향이 없다.
- 경로: `GET /health`, `POST /auth/signup`, `POST /auth/login`(둘 다 `{ accessToken, user }`), `GET /me`(기간 설정·카드/카테고리 목록 포함), `PATCH /me/settings`, `PUT /me/labels`(목록 통째로 저장 + renames로 이름 바꾸기), `GET·POST /transactions`, `PATCH·DELETE /transactions/:id`, 같은 형태로 `/installments`, `/fixed-expenses`, `POST /import`(화면 가져오기와 같은 JSON, 중복 건너뜀), `POST /ai/read-screenshot`(AI 캡처 읽기, 보관 중이라 기본 404)
- **단건 조회(`GET /transactions/:id` 등)는 만들지 않는다** (2026-12-30 결정). 화면이 목록만 쓰고 단건 조회를 부르는 곳이 없어서 목록 조회로 충분하다. 안 쓰는 경로를 두면 권한 검사와 테스트만 늘어난다. 필요한 화면이 생기면 그때 `{ id, userId }` 조건과 404로 만든다.
- 가져오기(`src/import/import.service.ts`): 한 건씩 저장할 때와 같은 DTO로 검사하고, 한 트랜잭션으로 저장한다(실패하면 카드 목록까지 그대로). 한 번에 5000건·2MB까지. 다른 경로의 본문은 100KB까지.
- 입력값 검사: class-validator. 카드·카테고리·결제수단은 **그 사용자 목록**에 있는 이름만 허용(`LabelsService.assertKnown`), 모르는 칸이 오면 400.
- 구조: `src/<기능>/` 마다 controller(사용자 id는 `@CurrentUser()`로만), service(첫 인자 userId), dto. DB 응답은 shared 타입 모양(날짜는 YYYY-MM-DD)으로 바꿔서 돌려준다.
- 시드(`src/seed.ts` → `src/demo-seed.ts`): 데모 계정(`DEMO_EMAIL`, 기본 demo@example.com)에 shared 샘플 데이터만 넣는다. 여러 번 실행해도 한 벌만 남고, `DEMO_EMAIL`이 데모가 아닌 계정이면 아무것도 바꾸지 않고 멈춘다.
- 테스트: `src/**/*.spec.ts`(단위), `test/*.e2e-spec.ts`(실제 DB). e2e는 DB 이름에 test가 없으면 실행을 거부한다.

## 목록 순서 (2026-12-28)

- 목록은 날짜순(고정지출은 그 기간의 결제일순). **같은 날짜 안에서만** 줄 앞 손잡이(⋮⋮)를 끌어서 순서를 바꾼다. 손잡이에 포커스 후 ↑↓로도 된다(키보드 우선). 다른 날짜 줄 위에는 놓이지 않는다. 그 날짜에 한 줄뿐이면 손잡이는 안 보인다.
- 저장: 각 항목의 `order`(작을수록 위). 없으면 그 날짜 맨 아래·입력 순서. 고정지출은 같은 날짜 + 같은 결제 종류(카드/계좌이체) 안에서. 규칙은 `shared/domain/order.ts`, 화면은 `web/src/lib/useRowDrag.tsx`. API 칸 `sort_order`(마이그레이션 20261228050000).
- 수정을 저장·취소하면 수정하던 줄로 다시 내려가서 잠깐 노랗게 표시한다.
- 목록 머리줄(선결제·날짜·사용처…)은 스크롤해도 화면 위에 붙어 있다(sticky). 그래서 목록 카드는 overflow-hidden 대신 overflow-clip.
- 위쪽 고정(PC, sm 이상): 탭 + 입력 폼이 화면 위에 붙는다(.sticky-top). 내려가면 그 위에 기간 ‹ › · 날짜 범위 · 총합 한 줄(.sticky-bar)이 나온다. 맨 위 헤더·기간 상세·요약 카드는 너무 커서 고정하지 않음. 고정 영역 높이는 --sticky-h 변수로 재서 목록 머리줄이 그 바로 아래 붙는다. 휴대폰은 화면이 좁아 고정하지 않음.

## 캡처로 가져오기 (2026-12-28, 무료 OCR)

- 토스 "○월에 쓴 돈" 같은 결제 내역 캡처(최대 5장, Ctrl+V·끌어다 놓기 가능)의 글자를 **브라우저 안에서** 읽어(tesseract.js, 한국어) **미리보기**로 보여 주고, 사용자가 확인·수정해서 체크한 줄만 일시불로 저장한다. 캡처는 저장하지도, 밖으로 보내지도 않는다.
- OCR 파일(worker·wasm·kor/eng 데이터)은 외부 CDN이 아니라 이 앱이 `/ocr/`에서 직접 제공한다. `web/vite.config.ts`의 플러그인이 dev 서버를 켤 때·build 때 `web/scripts/copy-ocr-data.mjs`로 node_modules에서 `web/public/ocr/`로 복사한다(git 제외). 언어 데이터는 압축을 풀어 둔다(.gz면 vite dev가 Content-Encoding: gzip으로 보내서 tesseract가 멈춤). 파일이 없으면 화면에 "개발 서버를 다시 켜 주세요" 안내.
- 한국어는 큰 모델(`@tesseract.js-data/kor` 4.0.0) + `preserve_interword_spaces`. 밝은 화면은 원본 그대로(흑백 변환하면 오히려 못 읽음), 다크 모드는 색만 뒤집어서 읽는다.
- 글자 → 줄: `shared/domain/screenshotRows.ts`의 `parseStatementText`. 날짜 머리글("오늘", "어제", "25일 금요일", "12월 27일") 아래 [사용처 … 금액] 줄, 그 아래 줄이 카드·계좌. 머리글 전 줄은 오늘. "+" 금액(입금·취소)과 금액만 있는 줄(합계)은 뺀다. 화면에는 년도가 없으니 오늘 기준으로 정한다.
- 카드는 화면 글자를 내 카드 이름에 맞춘다(하나만 맞을 때만). "계좌"로 나간 돈은 카드가 아니라서 체크를 빼 둔다. 카테고리는 **예전에 같은 사용처로 입력한 것**을 채운다. 비어 있는 줄은 저장 못 함.
- 이미 입력한 내역(날짜·사용처·금액·카드가 같음)과 캡처 여러 장에 겹쳐 찍힌 줄은 체크를 빼거나 한 번만 넣는다.
- 테스트용 캡처는 가짜 화면만(실제 내역 캡처는 확인 후 바로 지운다).

### AI(Claude) 읽기: 보관 중 (사용자 요청, 나중에 상용화할 때 다시 쓰기)

- `api/src/ai/`(`POST /ai/read-screenshot`, 모델 `claude-opus-5-6`, zod 구조화 출력, `fallbacks: "default"`), `web/src/api/client.ts`. 지우지 말 것. 지금 화면에서는 부르지 않는다. 서버도 `AI_ENABLED=true`일 때만 경로를 연다(기본 404).
- 키는 `api/.env`의 `ANTHROPIC_API_KEY`에만(없어도 서버는 뜨고, 켰을 때 그 기능만 503). web의 `VITE_` 변수로 옮기지 않는다. 사용자마다 하루 `AI_DAILY_LIMIT`번(기본 5, 사용자 결정). 횟수는 지금 서버 메모리라 재시작하면 0 → 상용화 때 DB로.

## 구조

쉬운 설명(React 화면 구성, 데이터 흐름)은 `docs/STRUCTURE.md`. 코드 주석은 한국어로, 파일 맨 위에 그 파일의 역할을 적는다.

```
household-ledger/
├─ web/                React 화면
│  └─ src/
│     ├─ components/ui/ shadcn/ui 부품 (button, input, card, tabs, table, label, separator)
│     ├─ lib/          utils.ts(cn), ui.ts(목록 표 공통 클래스)
│     ├─ components/   폼(EntryForm·InstallmentForm·FixedExpenseForm, 공통 formKit), 목록, Summary, Tabs,
│     │                AccountBar, PeriodSettingsForm, LabelManager(카드·카테고리 관리), DataTools, Badge, OptionPicker,
│     │                ScreenshotImport(캡처로 가져오기), AuthScreen(로그인·회원가입), BrowserDataImport(예전 브라우저 데이터), Feedback(로딩·오류·빈 상태)
│     ├─ lib/ocr.ts    브라우저 OCR (tesseract.js)
│     ├─ api/          client.ts (API 서버 호출, VITE_API_URL), token.ts (로그인 토큰 보관)
│     ├─ hooks/        useSession(로그인 상태), useLedger(일시불·할부·고정지출)
│     └─ storage/      LedgerStore 인터페이스(types), API 구현(apiStore), 되돌리기(ledgerSync), 예전 브라우저 데이터 읽기(browserData)
├─ shared/src/         web·api 공용
│  ├─ constants/       기본 카드·카테고리 목록, 목록 검사 규칙(labels.ts), 결제수단
│  ├─ domain/          period(기간), installments(회차·잔액), fixedExpenses(기간별 고정지출), monthTotals(합계), screenshotRows(캡처 읽은 줄 정리)
│  ├─ data/sampleData  샘플 데이터 (가짜만)
│  ├─ ledgerFile.ts    JSON 가져오기/내보내기 형식·검사·중복 판단
│  ├─ types.ts, utils.ts
│  └─ index.ts         모두 여기서 export → `import { ... } from '@household-ledger/shared'`
├─ api/                NestJS + Prisma
│  ├─ prisma/          schema.prisma, migrations/
│  ├─ src/             auth/ me/ labels/ transactions/ installments/ fixed-expenses/ import/ ai/ health/ prisma/ common/, seed.ts
│  └─ test/            e2e
└─ private/            실데이터 JSON (git 제외)
```

## 작업 방식

- 새 기능이나 구조 변경은 코드를 짜기 전에 폴더 구조와 만들 파일 목록을 먼저 보여주고 확인을 받는다.
