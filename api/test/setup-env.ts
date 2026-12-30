// e2e는 테스트 전용 DB를 쓴다 (.env.test의 DATABASE_URL). 실제 DB 주소를 넣지 말 것.
import { randomBytes } from 'node:crypto';
import { config } from 'dotenv';
config({ path: '.env.test', override: true, quiet: true });
// JWT_SECRET은 테스트를 돌릴 때마다 새로 만든다 (파일에 적어 둘 필요 없음)
process.env.JWT_SECRET = randomBytes(48).toString('base64url');
process.env.JWT_EXPIRES_IN = '7d';
// 시드 기본값과 다른 이메일로 테스트해서, 판별이 환경변수를 따르는지 같이 확인한다
process.env.DEMO_EMAIL = 'readonly-demo@example.com';
process.env.CORS_ORIGIN ??= 'http://localhost:5173';
delete process.env.AI_ENABLED;
delete process.env.ANTHROPIC_API_KEY;
