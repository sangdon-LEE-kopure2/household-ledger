import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { assertUserScoped } from './user-scope.js';

function createClient(databaseUrl: string) {
  const base = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  // 모든 쿼리에 사용자 조건이 있는지 검사 (user-scope.ts)
  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          assertUserScoped(model, operation, args);
          return query(args);
        },
      },
    },
  });
}

export type Db = ReturnType<typeof createClient>;
/** 일반 클라이언트와 트랜잭션 클라이언트 둘 다 받을 때 쓰는 타입. 사용자 조건 검사는 양쪽 모두 걸린다 */
export type DbClient = Pick<Db, 'user' | 'transaction' | 'installment' | 'fixedExpense'>;

@Injectable()
export class PrismaService implements OnModuleDestroy {
  /** 사용자 조건 검사가 걸린 Prisma 클라이언트. 서비스는 이것만 쓴다. */
  readonly db: Db;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    this.db = createClient(config.databaseUrl);
  }

  async onModuleDestroy() {
    await this.db.$disconnect();
  }
}
