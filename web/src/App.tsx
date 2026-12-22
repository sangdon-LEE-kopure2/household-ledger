import { useState } from 'react';
import { DataTools } from './components/DataTools';
import { EntryForm } from './components/EntryForm';
import { EntryList } from './components/EntryList';
import { FixedExpenseForm } from './components/FixedExpenseForm';
import { FixedExpenseList } from './components/FixedExpenseList';
import { InstallmentForm } from './components/InstallmentForm';
import { InstallmentList } from './components/InstallmentList';
import { PeriodSettingsForm } from './components/PeriodSettingsForm';
import { ProfileBar } from './components/ProfileBar';
import { Summary } from './components/Summary';
import { Tabs, type Tab } from './components/Tabs';
import {
  fixedInPeriod,
  installmentsInPeriod,
  monthTotals,
  currentPeriod,
  paymentDate,
  periodOf,
  periodRange,
  shiftPeriod,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';
import { useLedger } from './hooks/useLedger';
import { useProfiles } from './hooks/useProfiles';

const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}.${m}.${d}`;
};

export default function App() {
  const { profiles, current, period: settings, select, create, updatePeriod } = useProfiles();
  const ledger = useLedger(current?.id ?? null);
  const [tab, setTab] = useState<Tab>('일시불');
  const [showSettings, setShowSettings] = useState(false);
  // null이면 "이번 기간"을 따라감 (사용자의 시작일이 바뀌어도 맞게)
  const [pickedPeriod, setPickedPeriod] = useState<string | null>(null);
  // 목록에서 "수정"을 누른 항목 (폼이 수정 모드가 된다)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editingInst, setEditingInst] = useState<Installment | null>(null);
  const [editingFixed, setEditingFixed] = useState<FixedExpense | null>(null);
  const clearEditing = () => {
    setEditingTx(null);
    setEditingInst(null);
    setEditingFixed(null);
  };

  const thisPeriod = currentPeriod(settings);
  const period = pickedPeriod ?? thisPeriod;
  const range = periodRange(period, settings);
  const payOn = paymentDate(period, settings);

  const transactions = ledger.transactions.filter((t) => periodOf(t.date, settings) === period);
  const installments = installmentsInPeriod(ledger.installments, period, settings);
  const fixed = fixedInPeriod(ledger.fixedExpenses, period, settings);
  const totals = monthTotals(transactions, installments, fixed);
  const [y, m] = period.split('-').map(Number);

  return (
    <div className="app">
      <header className="top">
        <h1>가계부</h1>
        <nav className="month-nav">
          <button
            type="button"
            onClick={() => setPickedPeriod(shiftPeriod(period, -1))}
            aria-label="이전 기간"
          >
            ◀
          </button>
          <div>
            <h2>{settings.startDay === 1 ? `${y}년 ${m}월` : `${y}년 ${m}월 기간`}</h2>
            <p className="period-range">
              {shortDate(range.start)} ~ {shortDate(range.end)}
              {payOn && ` · ${shortDate(payOn)} 결제`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPickedPeriod(shiftPeriod(period, 1))}
            aria-label="다음 기간"
          >
            ▶
          </button>
          {period !== thisPeriod && (
            <button type="button" onClick={() => setPickedPeriod(null)}>
              이번 기간
            </button>
          )}
        </nav>
        <div className="top-right">
          <ProfileBar
            profiles={profiles}
            current={current}
            onSelect={(id) => {
              select(id);
              clearEditing();
              setPickedPeriod(null);
            }}
            onCreate={create}
            onOpenSettings={() => setShowSettings((v) => !v)}
          />
          {current && (
            <DataTools
              profileName={current.name}
              data={{
                transactions: ledger.transactions,
                installments: ledger.installments,
                fixedExpenses: ledger.fixedExpenses,
              }}
              onImport={ledger.importFile}
            />
          )}
        </div>
      </header>

      {showSettings && (
        <PeriodSettingsForm value={settings} onSave={updatePeriod} onClose={() => setShowSettings(false)} />
      )}

      <Summary totals={totals} />

      <Tabs
        value={tab}
        onChange={setTab}
        counts={{ 일시불: transactions.length, 할부: installments.length, 고정지출: fixed.length }}
      />

      {tab === '일시불' && (
        <>
          <EntryForm
            key={current?.id}
            onAdd={(t) => {
              ledger.addTransaction(t);
              setPickedPeriod(periodOf(t.date, settings)); // 저장한 건이 보이는 기간으로
            }}
            editing={editingTx}
            onUpdate={(t) => {
              ledger.updateTransaction(t);
              setPickedPeriod(periodOf(t.date, settings));
            }}
            onCancelEdit={() => setEditingTx(null)}
          />
          <EntryList
            transactions={transactions}
            onEdit={setEditingTx}
            editingId={editingTx?.id}
            onRemove={(id) => {
              if (editingTx?.id === id) setEditingTx(null);
              ledger.removeTransaction(id);
            }}
          />
        </>
      )}
      {tab === '할부' && (
        <>
          <InstallmentForm
            key={current?.id}
            onAdd={ledger.addInstallment}
            editing={editingInst}
            onUpdate={ledger.updateInstallment}
            onCancelEdit={() => setEditingInst(null)}
          />
          <InstallmentList
            rows={installments}
            onEdit={setEditingInst}
            editingId={editingInst?.id}
            onRemove={(id) => {
              if (editingInst?.id === id) setEditingInst(null);
              ledger.removeInstallment(id);
            }}
          />
        </>
      )}
      {tab === '고정지출' && (
        <>
          <FixedExpenseForm
            key={current?.id}
            period={period}
            onAdd={ledger.addFixedExpense}
            editing={editingFixed}
            onUpdate={ledger.updateFixedExpense}
            onCancelEdit={() => setEditingFixed(null)}
          />
          <FixedExpenseList
            period={period}
            rows={fixed}
            onEdit={setEditingFixed}
            editingId={editingFixed?.id}
            onUpdate={ledger.updateFixedExpense}
            onRemove={(id) => {
              if (editingFixed?.id === id) setEditingFixed(null);
              ledger.removeFixedExpense(id);
            }}
          />
        </>
      )}
    </div>
  );
}
