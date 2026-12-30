import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AiModule } from './ai/ai.module.js';
import { AuthGuard } from './auth/auth.guard.js';
import { APP_CONFIG, loadConfig } from './config.js';
import { FixedExpensesModule } from './fixed-expenses/fixed-expenses.module.js';
import { HealthController } from './health/health.controller.js';
import { ImportModule } from './import/import.module.js';
import { InstallmentsModule } from './installments/installments.module.js';
import { LabelsModule } from './labels/labels.module.js';
import { MeModule } from './me/me.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { TransactionsModule } from './transactions/transactions.module.js';

@Global()
@Module({
  providers: [{ provide: APP_CONFIG, useFactory: () => loadConfig() }],
  exports: [APP_CONFIG],
})
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    LabelsModule,
    MeModule,
    TransactionsModule,
    InstallmentsModule,
    FixedExpensesModule,
    ImportModule,
    AiModule,
  ],
  controllers: [HealthController],
  // 모든 경로에 인증 가드. 열어 둘 곳만 @Public()
  providers: [{ provide: APP_GUARD, useClass: AuthGuard }],
})
export class AppModule {}
