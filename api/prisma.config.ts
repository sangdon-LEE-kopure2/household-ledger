import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma CLI(마이그레이션)용 설정.
// Supabase에서는 마이그레이션을 풀러가 아닌 직접 연결(DIRECT_URL)로 돌린다.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node dist/seed.js',
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  },
});
