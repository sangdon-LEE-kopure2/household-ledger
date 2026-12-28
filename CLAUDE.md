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
- **데모 계정 1개**를 둔다 (포트폴리오에서 바로 눌러볼 수 있게). 시드에는 샘플 데이터만 넣는다.
- **실제 가계부 데이터는 공개 저장소와 데모 계정에 절대 넣지 않는다.**
- **비밀값은 `.env`에만.** DB 접속 정보, JWT 시크릿, 키는 `.env`에 두고 `.gitignore`로 제외한다. 저장소에는 값 없는 `.env.example`만 올린다.
- **환경변수는 배포 기준으로 나눈다.**
  - web: `VITE_API_URL`
  - api: `DATABASE_URL`(Supabase 풀러), `DIRECT_URL`(마이그레이션용 직접 연결), `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`(Vercel 주소, 쉼표로 여러 개), `PORT`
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
- **실데이터는 코드와 git에 절대 넣지 않는다.** 실제 거래 내역은 사용자가 앱에서 입력하거나 JSON 가져오기로 브라우저(localStorage)에만 넣는다.
  - 소스 코드, 테스트, 시드, 커밋, PR, 스크린샷에는 샘플 데이터만 쓴다.
  - 실데이터 JSON 파일은 `private/` 폴더나 `*.ledger.json` 이름으로만 둔다 (둘 다 .gitignore 됨).
- **실데이터는 사용자별로 관리한다.** 지금은 로그인 없이 "사용자(프로필)"로 나눠 localStorage에 따로 저장한다.
  - 화면 코드는 `src/storage/index.ts`의 `store`(LedgerStore 인터페이스)만 쓰고 localStorage를 직접 만지지 않는다. API로 옮길 때는 같은 인터페이스로 `apiStore`를 만들어 갈아끼운다. 로그인 후에는 "사용자(프로필)"가 로그인 계정이 된다.
- 지금(①단계까지)은 백엔드 없이 localStorage에 저장한다. ②단계부터 NestJS API로 옮긴다.
- 처음 실행하면 샘플 5건이 든 "샘플" 사용자로 시작한다. 샘플 사용처는 "샘플/예시/테스트"가 들어간 이름으로 한다.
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
npm run dev          # web 개발 서버 (아직 localStorage 사용, ③단계에서 API 연결)
npm run build        # shared + web 빌드
npm run build:api    # shared + api 빌드 (prisma generate 포함)
npm run dev:api      # api 개발 서버 (api/.env 필요)
npm run test:api     # api e2e (api/.env.test의 테스트 전용 DB 필요)
```

api 처음 준비: `api/.env.example`을 `api/.env`로 복사해 값 채우기 → `npm run prisma:deploy -w @household-ledger/api`(마이그레이션 적용) → `npm run build:api` → `npm run seed -w @household-ledger/api`(데모 계정).
스키마를 바꿀 때: `api/prisma/schema.prisma` 수정 → `npm run prisma:migrate -w @household-ledger/api -- --name 설명`.
shared를 고친 뒤 api에서 쓰려면 `npm run build -w @household-ledger/shared` (web은 원본을 바로 씀).

## API (②단계, `api/`)

- 인증: 모든 경로에 전역 가드(`src/auth/auth.guard.ts`). 열어 둘 곳만 `@Public()` (`/health`).
  - ②단계 임시: `AUTH_MODE=dev`면 `x-dev-user: 이메일` 헤더로 사용자 구분. 운영(NODE_ENV=production)에서는 켜지지 않는다. ③단계에서 JWT로 교체.
- 경로: `GET /health`, `GET /me`(기간 설정·카드/카테고리 목록 포함), `PATCH /me/settings`, `PUT /me/labels`(목록 통째로 저장 + renames로 이름 바꾸기), `GET·POST /transactions`, `PATCH·DELETE /transactions/:id`, 같은 형태로 `/installments`, `/fixed-expenses`, `POST /import`(화면 가져오기와 같은 JSON, 중복 건너뜀)
- 입력값 검사: class-validator. 카드·카테고리·결제수단은 **그 사용자 목록**에 있는 이름만 허용(`LabelsService.assertKnown`), 모르는 칸이 오면 400.
- 구조: `src/<기능>/` 마다 controller(사용자 id는 `@CurrentUser()`로만), service(첫 인자 userId), dto. DB 응답은 shared 타입 모양(날짜는 YYYY-MM-DD)으로 바꿔서 돌려준다.
- 시드(`src/seed.ts`): 데모 계정(`DEMO_EMAIL`, 기본 demo@example.com)에 shared 샘플 데이터만 넣는다.
- 테스트: `src/**/*.spec.ts`(단위), `test/*.e2e-spec.ts`(실제 DB). e2e는 DB 이름에 test가 없으면 실행을 거부한다.

## 구조

```
household-ledger/
├─ web/                React 화면
│  └─ src/
│     ├─ components/ui/ shadcn/ui 부품 (button, input, card, tabs, table, label, separator)
│     ├─ lib/          utils.ts(cn), ui.ts(목록 표 공통 클래스)
│     ├─ components/   폼(EntryForm·InstallmentForm·FixedExpenseForm, 공통 formKit), 목록, Summary, Tabs,
│     │                ProfileBar, PeriodSettingsForm, LabelManager(카드·카테고리 관리), DataTools, Badge, OptionPicker
│     ├─ hooks/        useProfiles(사용자·기간 설정), useLedger(일시불·할부·고정지출)
│     └─ storage/      LedgerStore 인터페이스(types), localStorage 구현(localStore, 키 household-ledger:v3:*), index의 store
├─ shared/src/         web·api 공용
│  ├─ constants/       기본 카드·카테고리 목록, 목록 검사 규칙(labels.ts), 결제수단
│  ├─ domain/          period(기간), installments(회차·잔액), fixedExpenses(기간별 고정지출), monthTotals(합계)
│  ├─ data/sampleData  샘플 데이터 (가짜만)
│  ├─ ledgerFile.ts    JSON 가져오기/내보내기 형식·검사·중복 판단
│  ├─ types.ts, utils.ts
│  └─ index.ts         모두 여기서 export → `import { ... } from '@household-ledger/shared'`
├─ api/                NestJS + Prisma
│  ├─ prisma/          schema.prisma, migrations/
│  ├─ src/             auth/ me/ labels/ transactions/ installments/ fixed-expenses/ import/ health/ prisma/ common/, seed.ts
│  └─ test/            e2e
└─ private/            실데이터 JSON (git 제외)
```

## 작업 방식

- 새 기능이나 구조 변경은 코드를 짜기 전에 폴더 구조와 만들 파일 목록을 먼저 보여주고 확인을 받는다.
