/**
 * App — 가계부 화면 전체를 조립하는 최상위 컴포넌트.
 *
 * 데이터 흐름
 *   useProfiles()  : 사용자(프로필) 목록, 고른 사용자, 그 사용자의 기간 기준·카드·카테고리
 *   useLedger(id)  : 고른 사용자의 일시불·할부·고정지출 "전체" 목록 + 추가/수정/삭제 함수
 *   shared 계산 함수: 전체 목록에서 "지금 보고 있는 기간"의 항목만 골라내고 합계를 낸다
 *
 * 화면 순서
 *   헤더(로고·사용자·버튼들) → 기간 이동 → (열린 패널: 기간 설정/카드·카테고리/캡처 가져오기)
 *   → 요약 카드 → [고정 영역: 기간·총합 한 줄, 탭, 입력 폼] → 목록
 *
 * 상태는 대부분 여기(App)에 두고, 아래 컴포넌트에는 props로 값과 콜백만 내려준다.
 * (전역 상태 라이브러리는 쓰지 않는다. 화면이 하나라 이 정도로 충분하다)
 */
// React 기본 훅. 상태(useState)·계산 캐시(useMemo)·DOM 참조(useRef)·부수 효과(useEffect)
import { useEffect, useMemo, useRef, useState } from 'react';
// 아이콘 (lucide-react)
import { ChevronLeft, ChevronRight, Wallet } from 'lucide-react';
// shadcn/ui 버튼. '@/'는 web/src 를 가리키는 경로 별칭(vite.config.ts, tsconfig)
import { Button } from '@/components/ui/button';
// 화면 조각들 (components/). 폼은 입력·수정, 목록은 표 보기
import { DataTools } from './components/DataTools';
// 계산·타입은 공통 패키지(shared/)에서 가져온다. 나중에 서버(api/)도 같은 함수를 쓴다
import { EntryForm } from './components/EntryForm';
import { EntryList } from './components/EntryList';
import { FixedExpenseForm } from './components/FixedExpenseForm';
import { FixedExpenseList } from './components/FixedExpenseList';
import { InstallmentForm } from './components/InstallmentForm';
import { InstallmentList } from './components/InstallmentList';
import { LabelManager } from './components/LabelManager';
import { ScreenshotImport } from './components/ScreenshotImport';
import { PeriodSettingsForm } from './components/PeriodSettingsForm';
import { ProfileBar } from './components/ProfileBar';
import { Summary } from './components/Summary';
import { Tabs, type Tab } from './components/Tabs';
import {
  formatWon,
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
// 커스텀 훅: 저장소(localStorage)에서 읽고 쓰는 일을 맡는다
import { useLedger } from './hooks/useLedger';
import { useProfiles } from './hooks/useProfiles';

// '2026-12-05' → '2026.12.5' (화면 표시용)
const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}.${m}.${d}`;
};

// main.tsx가 이 컴포넌트를 #root에 그린다
export default function App() {
  // 사용자(프로필) 관련 상태. period는 이름이 겹쳐서 settings로 받는다 (기간 기준: 시작일 등)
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
  // 고른 사용자의 내역 전체 (사용자가 바뀌면 다시 읽는다)
  const ledger = useLedger(current?.id ?? null);
  // 지금 보고 있는 탭과, 위쪽에 열려 있는 패널들
  const [tab, setTab] = useState<Tab>('일시불');
  const [showSettings, setShowSettings] = useState(false);
  const [showLabels, setShowLabels] = useState(false);
  const [showScreenshot, setShowScreenshot] = useState(false);
  // 위쪽 고정 영역 (아래 useStickyTop 참고)
  const { stickyRef, stuck } = useStickyTop();
  // null이면 "이번 기간"을 따라감 (사용자의 시작일이 바뀌어도 맞게)
  const [pickedPeriod, setPickedPeriod] = useState<string | null>(null);
  // 목록에서 "수정"을 누른 항목 (폼이 수정 모드가 된다)
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [editingInst, setEditingInst] = useState<Installment | null>(null);
  const [editingFixed, setEditingFixed] = useState<FixedExpense | null>(null);
  // 수정을 저장(또는 취소)하면, 수정하던 줄로 다시 내려가서 잠깐 표시한다 (목록이 길 때 다시 찾지 않게)
  const backToRow = (id: string) => {
    // 폼이 저장 뒤 입력칸으로 포커스를 옮기며 위로 올라가므로, 그 다음에 내려간다
    window.setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(id)}"]`);
      if (!row) return;
      row.scrollIntoView({ block: 'center', behavior: 'smooth' });
      row.classList.remove('row-flash');
      void row.offsetWidth; // 애니메이션 다시 시작
      row.classList.add('row-flash');
      window.setTimeout(() => row.classList.remove('row-flash'), 1800);
    }, 60);
  };
  // 사용자를 바꾸거나 카드 이름을 바꾸면 하던 수정은 모두 취소
  const clearEditing = () => {
    setEditingTx(null);
    setEditingInst(null);
    setEditingFixed(null);
  };

  // 기간 계산. period는 'YYYY-MM' 형태의 "기간 이름" (시작하는 달 기준. 예: 시작일 18이면 2026-12 기간 = 12/18 ~ 1/17)
  const thisPeriod = currentPeriod(settings);
  const period = pickedPeriod ?? thisPeriod;
  // 카드마다 이용기간이 다를 수 있다 (예: 국민 18~17일, 현대 20~19일). 표시는 가장 이른 날~가장 늦은 날
  const span = periodSpan(period, settings, labels.cards);
  const lastStartDay = span.groups.at(-1)?.startDay ?? settings.startDay;
  // 결제일 표시는 가장 늦게 끝나는 카드 기간 기준
  const payOn = paymentDate(period, { ...settings, startDay: lastStartDay });
  // 어떤 내역이 몇 월 기간에 들어가는지 (카드마다 기간이 다르므로 카드도 같이 본다)
  const periodOfTx = (t: { date: string; card: string }) =>
    periodOf(t.date, cardPeriod(settings, labels.cards, t.card));

  // 지금 기간에 속한 것만 골라낸 목록과 합계. 매 렌더마다 다시 계산하지만 데이터가 작아서 충분히 빠르다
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

  // 카드·카테고리 저장: 이름이 바뀐 것은 기존 내역에도 반영한 뒤 목록을 저장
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
  // 제목에 쓸 연·월 숫자
  const [y, m] = period.split('-').map(Number);

  // ---- 화면 ----
  return (
    <div className="app mx-auto max-w-6xl px-3 pt-4 pb-16 sm:px-5 sm:pt-6">
      {/* 맨 위 헤더: 로고 + 사용자 선택 + 각종 버튼 */}
      <header className="top mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight sm:text-2xl">
            <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Wallet className="size-4" />
            </span>
            가계부
          </h1>
          <div className="top-right flex flex-wrap items-center gap-1.5 sm:justify-end">
            {/* 사용자 고르기/새 사용자/기간 설정/카드·카테고리 버튼 */}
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
            {/* 캡처로 가져오기 / 파일 가져오기·내보내기 버튼 */}
            {current && (
              <DataTools
                profileName={current.name}
                data={{
                  transactions: ledger.transactions,
                  installments: ledger.installments,
                  fixedExpenses: ledger.fixedExpenses,
                }}
                onImport={importFile}
                onOpenScreenshot={() => setShowScreenshot((v) => !v)}
              />
            )}
          </div>
        </div>
        {/* 기간 이동: ‹ 이전 · 기간 이름과 날짜 범위 · 다음 › · (다른 기간이면) 이번 기간 */}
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
            {/* 카드마다 기간이 다르면 카드별 날짜 범위도 보여 준다 */}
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

      {/* 버튼으로 여닫는 패널들. key={current.id}: 사용자가 바뀌면 패널을 새로 만들어 입력 중이던 값을 비운다 */}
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

      {showScreenshot && current && (
        <ScreenshotImport
          key={current.id}
          cards={labels.cards}
          categories={labels.categories}
          existing={ledger.transactions}
          onSave={async (items) => {
            await ledger.addTransactions(items);
            setTab('일시불');
            // 저장한 건 중 가장 최근 날짜가 보이는 기간으로
            const last = items.reduce((a, b) => (a.date > b.date ? a : b));
            setPickedPeriod(periodOfTx(last));
          }}
          onClose={() => setShowScreenshot(false)}
        />
      )}

      {/* 요약 카드: 일시불·고정·할부·카드 합계·계좌이체·총합, 카드별·카테고리별 */}
      <Summary totals={totals} />

      {/* 위쪽 고정(PC): 내려가도 탭·입력 폼이 보이고, 기간·총합 한 줄이 붙는다. 목록 머리줄은 그 바로 아래에 고정 */}
      <div
        ref={stickyRef}
        className="sticky-top bg-background sm:sticky sm:top-0 sm:z-20 sm:-mx-1 sm:px-1 sm:pt-2"
      >
        {/* 고정 영역이 화면 맨 위에 붙었을 때만 보이는 한 줄 (기간 이동 + 총합) */}
        {stuck && (
          <div className="sticky-bar mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-3 py-1.5 text-sm shadow-xs">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setPickedPeriod(shiftPeriod(period, -1))}
              aria-label="이전 기간"
            >
              <ChevronLeft />
            </Button>
            <span className="font-semibold">
              {y}년 {m}월
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              onClick={() => setPickedPeriod(shiftPeriod(period, 1))}
              aria-label="다음 기간"
            >
              <ChevronRight />
            </Button>
            <span className="text-xs text-muted-foreground tabular">
              {shortDate(span.start)} ~ {shortDate(span.end)}
            </span>
            <span className="ml-auto flex items-baseline gap-2">
              <span className="text-xs text-muted-foreground">
                {totals.prepaid > 0 ? '총합 (남은 금액)' : '총합'}
              </span>
              <span className="sticky-total font-semibold tabular">{formatWon(totals.total)}</span>
              {totals.prepaid > 0 && (
                <span className="text-xs text-muted-foreground tabular">
                  선결제 {formatWon(totals.prepaid)} 제외
                </span>
              )}
            </span>
          </div>
        )}
        {/* 탭: 일시불 / 할부 / 고정지출 (숫자는 이번 기간 건수, Alt+1~3으로 이동) */}
        <Tabs
          value={tab}
          onChange={setTab}
          counts={{ 일시불: transactions.length, 할부: installments.length, 고정지출: fixed.length }}
        />
        {/* 탭별 입력 폼. editing이 있으면 그 항목을 고치는 '수정 모드'가 된다 */}
        {tab === '일시불' && (
          <>
            {/* 일시불 입력 폼. key: 사용자가 바뀌면 폼을 새로 만든다 */}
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
                backToRow(t.id);
              }}
              onCancelEdit={() => {
                if (editingTx) backToRow(editingTx.id);
                setEditingTx(null);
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
              onUpdate={(item) => {
                ledger.updateInstallment(item);
                backToRow(item.id);
              }}
              onCancelEdit={() => {
                if (editingInst) backToRow(editingInst.id);
                setEditingInst(null);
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
              onUpdate={(item) => {
                ledger.updateFixedExpense(item);
                backToRow(item.id);
              }}
              onCancelEdit={() => {
                if (editingFixed) backToRow(editingFixed.id);
                setEditingFixed(null);
              }}
            />
          </>
        )}
      </div>

      {/* 탭별 목록. 수정 버튼 → onEdit로 위 폼에 넘김, 드래그 순서 변경 → onReorder로 바뀐 줄만 저장 */}
      {tab === '일시불' && (
        <>
          <EntryList
            labels={labels}
            transactions={transactions}
            onEdit={setEditingTx}
            onUpdate={ledger.updateTransaction}
            onReorder={(changed) => changed.forEach(ledger.updateTransaction)}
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
          <InstallmentList
            labels={labels}
            rows={installments}
            period={period}
            onEdit={setEditingInst}
            onUpdate={ledger.updateInstallment}
            onReorder={(changed) => changed.forEach(ledger.updateInstallment)}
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
          <FixedExpenseList
            cards={labels.cards}
            period={period}
            rows={fixed}
            onEdit={setEditingFixed}
            editingId={editingFixed?.id}
            onUpdate={ledger.updateFixedExpense}
            onReorder={(changed) => changed.forEach(ledger.updateFixedExpense)}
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

/**
 * 위쪽 고정 영역(PC에서만 sticky). 높이를 --sticky-h로 알려서 목록 머리줄이 그 바로 아래에 붙게 하고,
 * 화면 맨 위에 붙었는지(stuck) 알려서 기간·총합 한 줄을 보여 준다.
 */
// 작동 방식
// - CSS 'sm:sticky'라서 휴대폰 폭에서는 position이 static → 고정하지 않음(높이 0으로 알림)
// - ResizeObserver: 폼 높이가 바뀌면(안내 문구 등) 다시 잰다
// - scroll 이벤트: 맨 위에 붙었는지 확인해서 stuck을 바꾼다
function useStickyTop() {
  const stickyRef = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = stickyRef.current;
    if (!el) return;
    const root = document.documentElement;
    const update = () => {
      const isSticky = getComputedStyle(el).position === 'sticky';
      root.style.setProperty('--sticky-h', isSticky ? `${el.offsetHeight}px` : '0px');
      setStuck(isSticky && el.getBoundingClientRect().top <= 0.5 && window.scrollY > 0);
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    // 화면에서 빠질 때 감시를 모두 해제 (메모리 누수 방지)
    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      root.style.removeProperty('--sticky-h');
    };
  }, []);
  return { stickyRef, stuck };
}
