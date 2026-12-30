# 코드 구성 한눈에 보기

가계부 웹앱의 폴더 구조와 React 화면 구성, 그리고 데이터가 흐르는 길을 정리한 문서입니다.
자세한 동작 규칙은 루트의 `CLAUDE.md`, 각 파일의 역할은 파일 맨 위 주석에 있습니다.

## 1. 저장소 전체 (npm workspaces)

```
household-ledger/
├─ web/      화면. React 19 + TypeScript + Vite, Tailwind 4 + shadcn/ui
├─ shared/   web과 api가 같이 쓰는 순수 TypeScript (타입, 기간·합계 계산, 파일 형식)
├─ api/      서버. NestJS + Prisma + PostgreSQL(Supabase)
├─ private/  내 실제 가계부 파일 (git에 안 올림)
└─ docs/     이 문서
```

- **shared를 따로 둔 이유**: "12월 기간이 언제부터 언제까지인지", "합계가 얼마인지" 같은 규칙을
  화면과 서버가 똑같이 계산해야 해서, 한 곳에 두고 둘 다 가져다 씁니다.
- 로그인한 계정의 내역은 **API 서버를 거쳐 DB**에 저장합니다. 브라우저에는 로그인 토큰만 둡니다.

## 2. 화면(web/src) 폴더

```
web/src/
├─ main.tsx            시작점. #root에 <App />을 그린다
├─ App.tsx             로그인 상태에 따라 화면 고르기 (로딩 / 로그인 / 가계부)
├─ LedgerApp.tsx       가계부 화면 전체 조립 + 대부분의 상태(지금 탭, 보고 있는 기간, 수정 중인 항목)
├─ api/
│  ├─ client.ts        서버 호출, 오류를 한국어 문구로
│  └─ token.ts         로그인 토큰 보관 (localStorage)
├─ hooks/
│  ├─ useSession.ts    로그인 확인(GET /me), 로그인·로그아웃, 만료 처리
│  └─ useLedger.ts     이 계정의 일시불·할부·고정지출 읽기와 불러오는 중/실패 상태
├─ storage/
│  ├─ types.ts         저장소 약속(LedgerStore 인터페이스)
│  ├─ apiStore.ts      API 서버에 저장하는 실제 구현
│  ├─ ledgerSync.ts    화면 먼저 바꾸기, 실패하면 되돌리기
│  ├─ browserData.ts   로그인 전에 브라우저에 있던 내역 (읽기 전용)
│  └─ index.ts         입구
├─ components/
│  ├─ AuthScreen       로그인·회원가입
│  ├─ BrowserDataImport  브라우저에 있던 가계부를 가져올지 묻는 화면
│  ├─ Feedback         로딩·오류·빈 상태·데모 안내
│  ├─ AccountBar       계정 이름 + 기간 설정/카드·카테고리 버튼
│  ├─ DataTools        캡처로 가져오기 / JSON 가져오기·내보내기 버튼
│  ├─ PeriodSettingsForm  기간 설정 패널 (시작일, 결제일)
│  ├─ LabelManager     카드·카테고리 관리 패널
│  ├─ ScreenshotImport 캡처 OCR → 미리보기 → 일시불로 저장
│  ├─ Summary          요약 카드 (합계, 카드별·카테고리별)
│  ├─ Tabs             일시불/할부/고정지출 탭 (Alt+1~3)
│  ├─ EntryForm / InstallmentForm / FixedExpenseForm   탭별 입력·수정 폼
│  ├─ EntryList / InstallmentList / FixedExpenseList   탭별 목록 표
│  ├─ formKit          폼 공통: Enter로 다음 칸, Ctrl+Enter 저장, 입력칸, 안내 줄
│  ├─ OptionPicker     번호·이름으로 고르는 선택 칸 (카드, 카테고리, 결제수단)
│  ├─ Badge            색 배지 (글자색 자동)
│  ├─ PrepaidCheck     선결제 체크박스
│  └─ ui/              shadcn/ui 기본 부품 (button, input, card, tabs 등. 직접 거의 안 고침)
├─ lib/
│  ├─ ui.ts            세 목록이 같이 쓰는 표 클래스 (머리줄 고정, 휴대폰 카드형)
│  ├─ useRowDrag.tsx   같은 날짜 안에서 끌어서 순서 바꾸기
│  ├─ ocr.ts           tesseract.js로 브라우저 안에서 캡처 글자 읽기 (무료)
│  └─ utils.ts         cn() 클래스 합치기
├─ api/client.ts       [보관 중] 유료 AI 캡처 읽기용 서버 호출. 지금은 안 씀
└─ styles/app.css      Tailwind 설정, 색 변수, Pretendard 글꼴, 애니메이션
```

## 3. React 화면 구성 (컴포넌트 나무)

```
<App>  로그인 전이면 <AuthScreen>, 로그인하면 ↓
<LedgerApp>
├─ <header>
│  ├─ <AccountBar>           계정·설정 버튼
│  ├─ <DataTools>            캡처/가져오기/내보내기
│  └─ <nav month-nav>        ‹ 기간 이름·날짜 범위 ›
├─ <PeriodSettingsForm>      (버튼으로 열 때만)
├─ <LabelManager>            (버튼으로 열 때만)
├─ <ScreenshotImport>        (버튼으로 열 때만)
├─ <Summary>
├─ [위쪽 고정 영역, PC만]
│  ├─ 기간·총합 한 줄       (스크롤해서 화면 위에 붙었을 때만)
│  ├─ <Tabs>
│  └─ 탭별 폼: <EntryForm> | <InstallmentForm> | <FixedExpenseForm>
│              └─ <TextField>, <OptionPicker> (formKit)
└─ 탭별 목록: <EntryList> | <InstallmentList> | <FixedExpenseList>
               └─ <PrepaidCheck>, <Badge>, 순서 손잡이(useRowDrag)
```

## 4. 데이터가 흐르는 길

```
DB ⇄ API 서버 ⇄ api/client ⇄ storage(apiStore, ledgerSync) ⇄ useLedger → LedgerApp → props → 컴포넌트
                                                              ↑                          │
                                                              └──── 콜백(onAdd 등) ──────┘
```

1. **읽기**: `useSession`이 계정 정보(기간 설정, 카드·카테고리)를, `useLedger`가 이 계정의 "전체" 내역을 읽습니다.
2. **기간 거르기**: LedgerApp이 shared 함수(`transactionsInPeriod`, `installmentsInPeriod`, `fixedInPeriod`)로
   지금 보고 있는 기간의 항목만 골라내고, `monthTotals`로 합계를 냅니다.
3. **그리기**: 골라낸 목록과 합계를 props로 폼·목록·요약에 내려줍니다.
4. **바꾸기**: 컴포넌트는 직접 저장하지 않고 `onAdd`, `onUpdate`, `onRemove`, `onReorder` 같은 콜백을 부릅니다.
   새 내역은 서버가 저장한 뒤에 화면에 넣고, 체크·수정·삭제·순서는 화면을 먼저 바꾼 뒤 서버에 보냅니다.
   서버 저장이 실패하면 화면을 원래대로 되돌리고 오류를 보여 줍니다 (`storage/ledgerSync.ts`).

상태 관리 라이브러리(Redux 등)는 쓰지 않습니다. 화면이 하나라서 "LedgerApp이 상태를 들고 props로 내려준다"로 충분합니다.

## 5. 핵심 개념

| 개념 | 뜻 | 어디서 |
|---|---|---|
| 기간 | 가계부의 한 달. 이름은 시작하는 달 `YYYY-MM`. 시작일 18이면 `2026-12` = 12/18~1/17 | shared/domain/period.ts |
| 카드별 기간 | 카드마다 시작일이 다를 수 있음 (예: 국민 18일, 현대 20일) | `cardPeriod`, `periodSpan` |
| 할부 회차 | 저장하지 않고, 구매 기간과 지금 기간의 차이로 계산 | shared/domain/installments.ts |
| 고정지출 | 한 번 등록하면 매 기간 자동. 기간별 금액 변경, 해지 가능 | shared/domain/fixedExpenses.ts |
| 선결제 | 체크한 줄은 모든 합계에서 빠짐 | shared/domain/monthTotals.ts |
| 같은 날 순서 | 끌어서 바꾼 순서를 `order`로 저장 | shared/domain/order.ts, lib/useRowDrag.tsx |

## 6. 키보드 중심 입력

- 폼: Enter = 다음 칸, 마지막 칸 Enter 또는 어디서나 Ctrl+Enter = 저장, 수정 중 Esc = 취소
- 선택 칸(OptionPicker): 번호 입력 후 Enter, 또는 이름 일부 입력 후 ↑↓·Enter
- 탭: Alt+1/2/3, 순서 손잡이: 포커스 후 ↑↓
- 한글 입력 중(조합 중) Enter는 무시해서 마지막 글자가 사라지지 않게 합니다.

## 7. 화면 모양(스타일)

- Tailwind 4 클래스를 직접 쓰고, 버튼·입력칸 같은 기본 부품은 shadcn/ui(`components/ui/`)를 씁니다.
- 640px 미만(휴대폰)에서는 표가 줄마다 카드 모양으로 바뀌고, 위쪽 고정은 하지 않습니다.
- `entry-table`, `edit-button` 같은 옛 클래스 이름은 테스트가 찾는 표식이라 남겨 둡니다.

## 8. 실행

```
npm install        처음 한 번 (shared도 같이 빌드됨)
npm run dev        화면 개발 서버 (http://localhost:5173, 서버도 켜져 있어야 로그인됨)
npm run build      배포용 빌드
npm run dev:api    서버 (DB 설정 필요, api/.env)
```
