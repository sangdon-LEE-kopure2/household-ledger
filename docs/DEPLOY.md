# 배포 안내 (Render + Vercel + Supabase)

```
브라우저 → Vercel (web/, 정적 화면) → Render (api/, NestJS) → Supabase (PostgreSQL)
```

비밀값은 저장소의 어떤 파일에도 쓰지 않는다. Render 화면에 직접 넣는다. 이 문서에는 이름과 출처만 적는다.

## 환경변수

### Render (API)

| 이름 | 값의 출처 | 비고 |
|---|---|---|
| `DATABASE_URL` | `api/.env`의 같은 이름. Supabase > Connect > **Transaction pooler** (포트 6543, 끝에 `?pgbouncer=true`) | 비밀. 서버가 쓰는 연결 |
| `DIRECT_URL` | `api/.env`의 같은 이름. Supabase > Connect > **Session pooler** (포트 5432) | 비밀. 빌드 때 마이그레이션 상태 확인에만 쓴다 |
| `JWT_SECRET` | **새로 만든다.** 로컬 값을 다시 쓰지 않는다 (아래 명령) | 비밀. 32자 이상. 바꾸면 모두 로그아웃된다 |
| `JWT_EXPIRES_IN` | `7d` | 로그인 유지 시간 |
| `DEMO_EMAIL` | `api/.env`의 같은 이름 (시드할 때 쓴 값) | 이 이메일의 계정이 읽기 전용. **다르게 넣으면 데모 계정에 쓰기가 열린다** |
| `CORS_ORIGIN` | 처음에는 `http://localhost:5173`, Vercel 주소가 나오면 그 주소로 교체 | 끝에 `/`를 붙이지 않는다 |
| `TRUST_PROXY_HOPS` | 처음에는 `0`, 배포 뒤 확인해서 교체 | 아래 "프록시 수 맞추기" |

JWT_SECRET 만들기 (나온 값을 Render에만 붙여 넣는다):

```
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

넣지 않는 것:

- `DEMO_PASSWORD`: 시드에만 쓴다. 시드는 로컬에서 하므로 서버에는 필요 없다.
- `NODE_ENV`: Render가 실행할 때 `production`으로 넣어 준다. 직접 넣으면 빌드에도 적용돼서 npm이 빌드 도구를 빼므로 넣지 않는다 (빌드 명령의 `--include=dev`가 한 번 더 막아 준다).
- `PORT`: Render가 넣어 준다. 서버는 이 값을 읽고 `0.0.0.0`으로 연다.
- `AI_ENABLED`, `ANTHROPIC_API_KEY`, `AI_DAILY_LIMIT`: AI 읽기는 보관 중이다. 없으면 꺼진 상태라 경로가 404다.

### Vercel (화면)

| 이름 | 값의 출처 | 비고 |
|---|---|---|
| `VITE_API_URL` | Render 서비스 주소 (`https://….onrender.com`) | 비밀 아님. 브라우저에 그대로 보인다. 빌드할 때 들어가므로 바꾸면 다시 배포해야 한다 |

`VITE_`로 시작하는 변수에는 비밀값을 넣지 않는다.

## 배포 순서

화면이 API 주소를 알아야 빌드되고, API는 화면 주소를 알아야 요청을 받아 준다. 그래서 API → 화면 → API의 `CORS_ORIGIN` 교체 순서로 한다.

### 0. 준비

- [ ] 배포할 내용이 GitHub `main`에 올라가 있다 (`render.yaml`, `web/vercel.json` 포함)
- [ ] 마이그레이션이 모두 적용돼 있다: `npm run prisma:status -w @household-ledger/api`
- [ ] 데모 계정이 시드돼 있다

### 1. Render: API 올리기

1. <https://dashboard.render.com> 에서 **New > Blueprint**
2. 저장소 옆 **Connect** (처음이면 GitHub 연결을 먼저 허용)
3. Blueprint 이름을 적고 브랜치는 `main`. Blueprint Path는 비워 둔다 (루트의 `render.yaml`을 읽는다)
4. 환경변수 값을 묻는 칸에 위 표대로 넣는다
5. 만들어질 서비스가 `household-ledger-api` 하나, 무료(free), Singapore인지 보고 **Deploy Blueprint**
6. 배포가 끝나면 서비스 화면의 주소(`https://….onrender.com`)를 복사하고, 뒤에 `/health`를 붙여 열어 `{"ok":true}`를 확인한다

리전은 만든 뒤에 바꿀 수 없다. `render.yaml`의 `sync: false` 변수는 처음 만들 때만 묻는다. 그 뒤에 값을 바꾸거나 변수를 더할 때는 서비스의 **Environment** 화면에서 한다.

### 2. Vercel: 화면 올리기

1. <https://vercel.com/new> 에서 같은 저장소를 **Import**
2. **Root Directory**를 `web`으로 바꾼다 (꼭 필요. 나머지는 `web/vercel.json`이 정한다)
3. 나머지는 그대로 둔다: Framework `Vite`, Build Command `npm run build`, Output Directory `dist`, Install Command는 기본값
4. **Environment Variables**에 `VITE_API_URL` = 1에서 복사한 Render 주소 (끝에 `/` 없이)
5. **Deploy** 후 나온 주소(`https://….vercel.app`)를 복사한다

Root Directory 설정의 "Include files outside the root directory in the Build Step"은 켜 둔다(기본값). 끄면 `shared/`를 못 읽어 빌드가 실패한다.

### 3. Render: CORS_ORIGIN 바꾸기

1. Render 서비스 > **Environment**에서 `CORS_ORIGIN`을 Vercel 주소로 바꾸고 저장한다 (끝에 `/` 없이)
2. 다시 배포되면 Vercel 주소에서 로그인해 본다

**왜 나중에 바꾸나:** 브라우저는 다른 도메인의 API가 허용한 주소에서만 응답을 읽게 해 준다. API를 먼저 올릴 때는 Vercel 주소가 아직 없는데, `CORS_ORIGIN`이 비어 있으면 서버가 뜨지 않는다. 그래서 임시로 로컬 주소를 넣고 나중에 바꾼다. 바꾸기 전에는 Vercel 화면에서 로그인할 때 "서버에 연결하지 못했어요"가 나오는 것이 정상이다.

주소는 정확히 일치해야 한다. Vercel이 커밋마다 만드는 미리보기 주소는 허용 목록에 없어서 로그인이 안 된다. 여러 개를 허용하려면 쉼표로 나눈다.

### 4. 프록시 수 맞추기 (TRUST_PROXY_HOPS)

로그인 횟수 제한은 IP로 센다. Render에서는 요청이 프록시를 거쳐 오므로 몇 단계인지 알려 줘야 진짜 사용자 IP가 보인다. Render 문서에서 단계 수를 찾지 못해 배포한 뒤 직접 재서 정한다.

- 너무 작으면: 여러 사용자가 한 IP로 묶여서 남 때문에 429가 나온다. 불편하지만 안전하다. 그래서 `0`으로 시작한다.
- 너무 크면: 가짜 `X-Forwarded-For` 헤더로 횟수 제한을 피할 수 있다. 위험하다.

재는 방법: 틀린 비밀번호로 `POST /auth/login`을 여러 번 보내면서 응답 헤더 `X-RateLimit-Remaining`을 본다.

1. 값을 1, 2, 3으로 올려 가며, 같은 PC에서 보낼 때 숫자가 1씩 줄고 휴대폰 데이터 같은 다른 회선은 따로 세는 값을 찾는다.
2. 그 값에서 `X-Forwarded-For: 1.2.3.4`를 매번 다르게 넣어도 숫자가 계속 줄어야 한다. 다시 9로 돌아가면 값이 너무 큰 것이니 1 줄인다.

## 배포 후 확인

- [ ] `https://<API>/health`가 `{"ok":true}`
- [ ] 토큰 없이 `https://<API>/me`를 열면 401
- [ ] Vercel 주소에서 데모 계정으로 로그인되고 샘플 내역이 보인다
- [ ] 데모 계정에서 입력·수정·삭제가 꺼져 있고 읽기 전용 안내가 보인다
- [ ] 내 계정으로 로그인하면 내역 건수가 로컬에서 본 것과 같다
- [ ] 내 계정에서 테스트 내역 1건 추가 → 새로고침 → 삭제
- [ ] 로그아웃 후 로그인 화면으로 간다
- [ ] 캡처로 가져오기가 글자를 읽는다 (실제 내역이 담긴 화면을 공유하거나 저장하지 않는다)
- [ ] `TRUST_PROXY_HOPS`를 재서 바꿨다
- [ ] 포트폴리오 소개 글에 데모 이메일과 비밀번호를 적었다 (로그인 화면이 그렇게 안내한다)

## 빌드와 시작 명령

| | Render (API) | Vercel (화면) |
|---|---|---|
| 실행 위치 | 저장소 루트 | `web/` |
| 설치 | `npm ci --include=dev` | 기본값 (저장소 루트의 workspaces를 설치) |
| 빌드 | `npm run build:api` → `prisma:status` | `npm run build` |
| 시작 | `node api/dist/main.js` | 없음 (정적 파일 `web/dist`) |

- Node는 22로 고정했다 (루트와 `web/`의 `package.json` `engines`). 로컬에서 테스트한 버전과 같다. 고정하지 않으면 두 서비스 모두 26을 쓴다.
- `shared/`는 설치가 끝날 때 `postinstall`이 빌드한다. 화면은 `shared/`의 원본을 바로 읽어서 같이 묶는다.
- Prisma 클라이언트는 git에 없고 `build:api`의 `prisma generate`가 만든다.
- argon2는 Linux(x64)용으로 미리 빌드된 파일이 패키지에 들어 있어서 컴파일러가 필요 없다.

### 마이그레이션을 시작 명령에 넣지 않은 이유

- 무료 서비스는 15분 동안 요청이 없으면 꺼지고 다음 요청에 다시 켜진다. 시작 명령에 넣으면 **켜질 때마다** 마이그레이션 도구가 돌아서 더 늦게 켜지고, 그 연결이 실패하면 서버도 안 뜬다.
- 실제 데이터가 든 DB의 구조를 바꾸는 일은 push만으로 자동 실행되지 않고 사람이 확인하고 하는 것이 이 프로젝트의 규칙이다.
- 배포 전에 한 번만 실행하는 Render의 Pre-deploy command는 유료 전용이다.

대신 빌드 끝에 `prisma:status`(읽기 전용)를 넣었다. 적용 안 된 마이그레이션이 있으면 **배포가 실패하고 이전 버전이 계속 돈다.** DB에 연결하지 못해도 빌드가 실패한다.

스키마를 바꾼 배포는 이 순서로 한다: 로컬에서 `npm run prisma:deploy -w @household-ledger/api` → push. 이전 버전 서버가 잠깐 새 구조의 DB를 쓰게 되므로, 칸을 지우거나 이름을 바꿀 때는 두 번에 나눠 배포한다.

시드도 자동으로 실행하지 않는다. 데모 내역을 되돌릴 때만 로컬에서 `npm run seed -w @household-ledger/api`.

## 알아 둘 점

- **로컬과 배포가 같은 Supabase DB를 쓴다.** `api/.env`가 이 DB를 가리키는 동안 로컬에서 입력·삭제한 것도 실제 데이터에 반영된다.
- **`npm run prisma:migrate`(migrate dev)를 이 DB에 실행하지 않는다.** 개발용 명령이라 상태가 어긋나면 DB를 비우자고 물을 수 있다. 새 마이그레이션은 별도의 개발용 DB에서 만들고, 이 DB에는 `prisma:deploy`만 쓴다.
- 무료 API 서버는 쉬다가 켜지는 데 1분쯤 걸린다. 화면은 90초까지 기다린다.
- Supabase 무료 프로젝트는 일주일쯤 쓰지 않으면 멈출 수 있다. 멈추면 Supabase 화면에서 다시 켠다.
- 가끔 화면의 "내보내기"로 백업한다. 파일은 저장소에 두려면 `private/` 안에만 둔다.
- 회원가입은 누구나 할 수 있다. 계정마다 자기 내역만 보인다.
- 로그인 횟수는 서버 메모리에 세므로 서버가 다시 켜지면 0부터 센다.

## 되돌리기

- API: Render 서비스의 배포 목록에서 이전 배포로 Rollback. DB 구조는 되돌아가지 않는다.
- 화면: Vercel의 Deployments에서 이전 배포를 다시 운영 주소로 지정한다.
