import { Global, Module } from '@nestjs/common';
import { AiModule } from './ai/ai.module.js';
import { AuthModule } from './auth/auth.module.js';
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
    AuthModule,
    MeModule,
    TransactionsModule,
    InstallmentsModule,
    FixedExpensesModule,
    ImportModule,
    AiModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
