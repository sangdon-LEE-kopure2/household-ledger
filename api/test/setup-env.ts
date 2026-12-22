// e2e는 테스트 전용 DB를 쓴다 (.env.test). 실제 DB 주소를 넣지 말 것.
import { config } from 'dotenv';
config({ path: '.env.test', override: true });
