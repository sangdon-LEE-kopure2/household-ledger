import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTools } from './components/DataTools';
import { EntryForm } from './components/EntryForm';
import { EntryList } from './components/EntryList';
import { FixedExpenseForm } from './components/FixedExpenseForm';
import { FixedExpenseList } from './components/FixedExpenseList';
import { InstallmentForm } from './components/InstallmentForm';
import { InstallmentList } from './components/InstallmentList';
import { LabelManager } from './components/LabelManager';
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
  cardPeriod,
  periodSpan,
  transactionsInPeriod,
  shiftPeriod,
  TRANSFER,
  usedLabels,
  withMissingLabels,
  type LabelRenames,
  type LabelSettings,
  type LedgerFile,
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
  const {
    profiles,
    current,
    period: settings,
    select,
    create,
    updatePeriod,
    labels,
    updateLabels,
  } = useProfiles();
  const ledger = useLedger(current?.id ?? null);
  const [tab, setTab] = useState<Tab>('일시불');
  const [showSettings, setShowSettings] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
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
  // 카드마다 이용기간이 다를 수 있다 (예: 국민 18~17일, 현대 20~19일). 표시는 가장 이른 날~가장 늦은 날
  const span = periodSpan(period, settings, labels.cards);
  const lastStartDay = span.groups.at(-1)?.startDay ?? settings.startDay;
  const payOn = paymentDate(period, { ...settings, startDay: lastStartDay });
  const periodOfTx = (t: { date: string; card: string }) =>
    periodOf(t.date, cardPeriod(settings, labels.cards, t.card));

  const transactions = transactionsInPeriod(ledger.transactions, period, settings, labels.cards);
  const installments = installmentsInPeriod(ledger.installments, period, settings, labels.cards);
  const fixed = fixedInPeriod(ledger.fixedExpenses, period, settings, labels.cards);
  const totals = monthTotals(transactions, installments, fixed, labels);

  // 카드·카테고리별 사용 건수 (전체 기간). 쓰는 중인 항목은 지울 수 없게 한다
  const usage = useMemo(() => {
    const count = (names: string[]) => {
      const m = new Map<string, number>();
      for (const n of names) m.set(n, (m.get(n) ?? 0) + 1);
      return m;
    };
    return {
      cards: count([
        ...ledger.transactions.map((t) => t.card),
        ...ledger.installments.map((t) => t.card),
        ...ledger.fixedExpenses.map((t) => t.method).filter((m) => m !== TRANSFER),
      ]),
      categories: count([
        ...ledger.transactions.map((t) => t.category),
        ...ledger.installments.map((t) => t.category),
      ]),
    };
  }, [ledger.transactions, ledger.installments, ledger.fixedExpenses]);

  const saveLabels = async (next: LabelSettings, renames: LabelRenames) => {
    await ledger.renameLabels(renames);
    await updateLabels(next);
    clearEditing();
  };

  // 가져오기: 목록에 없는 카드·카테고리는 회색으로 추가한다
  const importFile = async (file: LedgerFile) => {
    const { labels: next, added } = withMissingLabels(labels, usedLabels(file));
    if (added.cards.length || added.categories.length) await updateLabels(next);
    await ledger.importFile(file);
    return added;
  };
  const [y, m] = period.split('-').map(Number);

  return (
    <div className="app mx-auto max-w-6xl px-3 pt-4 pb-16 sm:px-5 sm:pt-6">
      <header className="top mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="size-4" />
            </span>
            가계부
          </h1>
          <div className="top-right flex flex-wrap items-center gap-1.5 sm:justify-end">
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
              onOpenLabels={() => setShowLabels((v) => !v)}
            />
            {current && (
              <DataTools
                profileName={current.name}
                data={{
                  transactions: ledger.transactions,
                  installments: ledger.installments,
                  fixedExpenses: ledger.fixedExpenses,
                }}
                onImport={importFile}
              />
            )}
          </div>
        </div>
        <nav className="month-nav flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setPickedPeriod(shiftPeriod(period, -1))}
            aria-label="이전 기간"
          >
            <ChevronLeft />
          </Button>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
              {span.start.endsWith('-01') && span.groups.length === 0
                ? `${y}년 ${m}월`
                : `${y}년 ${m}월 기간`}
            </h2>
            <p className="period-range text-xs text-muted-foreground tabular">
              {shortDate(span.start)} ~ {shortDate(span.end)}
              {payOn && ` · ${shortDate(payOn)} 결제`}
            </p>
            {span.groups.length > 0 && (
              <p className="period-groups flex flex-wrap gap-x-3 text-[11px] text-muted-foreground">
                {span.groups.map((g) => (
                  <span key={g.startDay}>
                    {g.cards.join('·')} {shortDate(g.start).slice(5)}~{shortDate(g.end).slice(5)}
                  </span>
                ))}
              </p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            onClick={() => setPickedPeriod(shiftPeriod(period, 1))}
            aria-label="다음 기간"
          >
            <ChevronRight />
          </Button>
          {period !== thisPeriod && (
            <Button type="button" variant="secondary" size="sm" onClick={() => setPickedPeriod(null)}>
              이번 기간
            </Button>
          )}
        </nav>
      </header>

      {showSettings && (
        <PeriodSettingsForm value={settings} onSave={updatePeriod} onClose={() => setShowSettings(false)} />
      )}

      {showLabels && current && (
        <LabelManager
          key={current.id}
          value={labels}
          defaultStartDay={settings.startDay}
          usage={usage}
          onSave={saveLabels}
          onClose={() => setShowLabels(false)}
        />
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
            cards={labels.cards}
            categories={labels.categories}
            onAdd={(t) => {
              ledger.addTransaction(t);
              setPickedPeriod(periodOfTx(t)); // 저장한 건이 보이는 기간으로
            }}
            editing={editingTx}
            onUpdate={(t) => {
              ledger.updateTransaction(t);
              setPickedPeriod(periodOfTx(t));
            }}
            onCancelEdit={() => setEditingTx(null)}
          />
          <EntryList
            labels={labels}
            transactions={transactions}
            onEdit={setEditingTx}
            onUpdate={ledger.updateTransaction}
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
            cards={labels.cards}
            categories={labels.categories}
            onAdd={ledger.addInstallment}
            editing={editingInst}
            onUpdate={ledger.updateInstallment}
            onCancelEdit={() => setEditingInst(null)}
          />
          <InstallmentList
            labels={labels}
            rows={installments}
            period={period}
            onEdit={setEditingInst}
            onUpdate={ledger.updateInstallment}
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
            cards={labels.cards}
            period={period}
            onAdd={ledger.addFixedExpense}
            editing={editingFixed}
            onUpdate={ledger.updateFixedExpense}
            onCancelEdit={() => setEditingFixed(null)}
          />
          <FixedExpenseList
            cards={labels.cards}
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
