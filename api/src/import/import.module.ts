import { Module } from '@nestjs/common';
import { FixedExpensesModule } from '../fixed-expenses/fixed-expenses.module.js';
import { InstallmentsModule } from '../installments/installments.module.js';
import { TransactionsModule } from '../transactions/transactions.module.js';
import { ImportController } from './import.controller.js';
import { ImportService } from './import.service.js';

@Module({
  imports: [TransactionsModule, InstallmentsModule, FixedExpensesModule],
  controllers: [ImportController],
  providers: [ImportService],
})
export class ImportModule {}
