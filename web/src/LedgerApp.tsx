/**
 * LedgerApp — 로그인한 뒤의 가계부 화면 전체를 조립하는 컴포넌트.
 *
 * 데이터 흐름
 *   me (App에서 받음)  : 계정 이름, 데모 여부, 기간 기준, 카드·카테고리
 *   useLedger(store)  : 이 계정의 일시불·할부·고정지출 "전체" 목록 + 추가/수정/삭제 함수 (API 서버에 저장)
 *   shared 계산 함수    : 전체 목록에서 "지금 보고 있는 기간"의 항목만 골라내고 합계를 낸다
 *
 * 화면 순서
 *   헤더(로고·계정·버튼들) → 기간 이동 → (열린 패널: 기간 설정/카드·카테고리/캡처 가져오기)
 *   → 요약 카드 → [고정 영역: 기간·총합 한 줄, 탭, 입력 폼] → 목록
 *
 * 상태는 대부분 여기에 두고, 아래 컴포넌트에는 props로 값과 콜백만 내려준다.
 * (전역 상태 라이브러리는 쓰지 않는다. 화면이 하나라 이 정도로 충분하다)
 */
// React 기본 훅. 상태(useState)·계산 캐시(useMemo)·부수 효과(useEffect)
import { useEffect, useMemo, useState } from 'react';
// 아이콘 (lucide-react)
import { ChevronLeft, ChevronRight, LogOut, Wallet } from 'lucide-react';
// shadcn/ui 버튼. '@/'는 web/src 를 가리키는 경로 별칭(vite.config.ts, tsconfig)
import { Button } from '@/components/ui/button';
// 화면 조각들 (components/). 폼은 입력·수정, 목록은 표 보기
import { AccountBar } from './components/AccountBar';
import { BrowserDataImport } from './components/BrowserDataImport';
import { DataTools, importSummary } from './components/DataTools';
// 계산·타입은 공통 패키지(shared/)에서 가져온다. 서버(api/)도 같은 함수를 쓴다
import { EntryForm } from './components/EntryForm';
import { EntryList } from './components/EntryList';
import { DemoBanner, EmptyLedger, ErrorToast, LedgerSkeleton, LoadError } from './components/Feedback';
import { FixedExpenseForm } from './components/FixedExpenseForm';
import { FixedExpenseList } from './components/FixedExpenseList';
import { InstallmentForm } from './components/InstallmentForm';
import { InstallmentList } from './components/InstallmentList';
import { LabelManager } from './components/LabelManager';
import { ScreenshotImport } from './components/ScreenshotImport';
import { PeriodSettingsForm } from './components/PeriodSettingsForm';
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
  type LabelRenames,
  type LabelSettings,
  type PeriodSettings,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';
import { saveErrorText, type Api, type Me } from './api/client';
import { useLedger } from './hooks/useLedger';
import { createApiStore } from './storage';
import { dismissImport, findBrowserLedgers, markImported, type BrowserLedger } from './storage/browserData';

// '2026-12-05' → '2026.12.5' (화면 표시용)
const shortDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return `${y}.${m}.${d}`;
};

interface Props {
  me: Me;
  api: Api;
  /** 기간 설정·카드 목록을 저장한 뒤 계정 정보에 반영 */
  setMe: (patch: Partial<Me>) => void;
  onLogout: () => void;
}

export function LedgerApp({ me, api, setMe, onLogout }: Props) {
  const { period: settings, labels, isDemo: readOnly } = me;
  const [store] = useState(() => createApiStore(api));
  // 이 계정의 내역 전체
  const { data: ledger, load, reload, sync, writeThenReload } = useLedger(store);
  const ready = load.status === 'ready';
  // 목록에서 바로 바꾼 것(체크·삭제·순서)이 저장되지 않았을 때의 알림
  const [toast, setToast] = useState('');
  const attempt = (job: Promise<void>) => {
    setToast('');
    job.catch((e) => setToast(saveErrorText(e)));
  };
  // 로그인 전에 이 브라우저에 있던 가계부. 데모 계정에는 묻지 않는다
  const [browserLedgers, setBrowserLedgers] = useState(() => (readOnly ? [] : findBrowserLedgers(me.id)));
  // 가져온 뒤 결과를 보여 주는 동안에는 계정이 비어 있지 않아도 그 화면을 유지한다
  const [importing, setImporting] = useState(false);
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
  // 카드 이름을 바꾸면 하던 수정은 모두 취소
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

  // 카드·카테고리 저장: 이름이 바뀐 것은 서버가 기존 내역에도 반영하므로 내역을 다시 읽는다
  const saveLabels = async (next: LabelSettings, renames: LabelRenames) => {
    await writeThenReload(() => store.saveLabels(next, renames));
    setMe({ labels: next });
    clearEditing();
  };
  const savePeriod = async (next: PeriodSettings) => {
    await store.savePeriod(next);
    setMe({ period: next });
  };

  // 가져오기: 목록에 없던 카드·카테고리는 서버가 회색으로 추가하므로 계정 정보도 다시 읽는다
  const importFile = async (file: unknown) => {
    const result = await writeThenReload(() => store.importFile(file));
    if (result.addedLabels.cards.length || result.addedLabels.categories.length) await refreshMe();
    return result;
  };
  // 실패해도 저장은 끝난 뒤라 넘어간다 (새 이름은 다음에 열 때까지 회색 배지로 보인다)
  const refreshMe = async () => {
    const fresh = await api.get<Me>('/me').catch(() => null);
    if (fresh) setMe(fresh);
  };

  // 브라우저에 있던 가계부 옮기기. 설정을 먼저 옮겨야 카드별 기간과 색이 그대로 맞는다.
  // 도중에 실패하면 내역은 하나도 안 들어간 상태라 그대로 다시 누르면 된다
  const importBrowserLedger = async (ledger: BrowserLedger) => {
    setImporting(true);
    try {
      if (ledger.period) await store.savePeriod(ledger.period);
      if (ledger.labels) await store.saveLabels(ledger.labels);
      const result = await writeThenReload(() => store.importFile(ledger.file));
      markImported(ledger.id);
      await refreshMe();
      return result;
    } catch (e) {
      setImporting(false);
      throw e;
    }
  };
  const isEmpty =
    ready && !ledger.transactions.length && !ledger.installments.length && !ledger.fixedExpenses.length;
  if (browserLedgers.length > 0 && (isEmpty || importing)) {
    const close = () => {
      setBrowserLedgers([]);
      setImporting(false);
    };
    return (
      <BrowserDataImport
        ledgers={browserLedgers}
        accountEmail={me.email}
        onImport={importBrowserLedger}
        onLater={close}
        onNever={() => {
          dismissImport(me.id);
          close();
        }}
        onDone={close}
      />
    );
  }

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
            {/* 계정 이름/기간 설정/카드·카테고리 */}
            <AccountBar
              me={me}
              disabled={readOnly || !ready}
              onOpenSettings={() => setShowSettings((v) => !v)}
              onOpenLabels={() => setShowLabels((v) => !v)}
            />
            {/* 캡처로 가져오기 / 파일 가져오기·내보내기 버튼 */}
            {ready && (
              <DataTools
                profileName={me.name}
                readOnly={readOnly}
                data={ledger}
                onImport={importFile}
                onOpenScreenshot={() => setShowScreenshot((v) => !v)}
              />
            )}
            <Button type="button" variant="ghost" size="sm" className="logout-button" onClick={onLogout}>
              <LogOut />
              로그아웃
            </Button>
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

      {readOnly && <DemoBanner />}

      {/* 버튼으로 여닫는 패널들 */}
      {showSettings && (
        <PeriodSettingsForm value={settings} onSave={savePeriod} onClose={() => setShowSettings(false)} />
      )}

      {showLabels && (
        <LabelManager
          value={labels}
          defaultStartDay={settings.startDay}
          usage={usage}
          onSave={saveLabels}
          onClose={() => setShowLabels(false)}
        />
      )}

      {showScreenshot && (
        <ScreenshotImport
          cards={labels.cards}
          categories={labels.categories}
          existing={ledger.transactions}
          onSave={async (items) => {
            // 한 번에 보내서 전부 저장되거나 전부 안 되거나 둘 중 하나가 되게 한다
            const result = await importFile({ transactions: items });
            if (result.skipped || result.errors.length) setToast(importSummary(result));
            setTab('일시불');
            // 저장한 건 중 가장 최근 날짜가 보이는 기간으로
            const last = items.reduce((a, b) => (a.date > b.date ? a : b));
            setPickedPeriod(periodOfTx(last));
          }}
          onClose={() => setShowScreenshot(false)}
        />
      )}

      {/* 요약 카드: 일시불·고정·할부·카드 합계·계좌이체·총합, 카드별·카테고리별 */}
      {load.status === 'loading' && <LedgerSkeleton />}
      {load.status === 'error' && <LoadError message={load.message} onRetry={reload} />}
      {ready && <Summary totals={totals} />}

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
        {ready && (
          <Tabs
            value={tab}
            onChange={setTab}
            counts={{ 일시불: transactions.length, 할부: installments.length, 고정지출: fixed.length }}
          />
        )}
        {/* 탭별 입력 폼. editing이 있으면 그 항목을 고치는 '수정 모드'가 된다 */}
        {ready && tab === '일시불' && (
          <>
            {/* 일시불 입력 폼 */}
            <EntryForm
              readOnly={readOnly}
              cards={labels.cards}
              categories={labels.categories}
              onAdd={async (t) => {
                await sync.transactions.add(t);
                setPickedPeriod(periodOfTx(t)); // 저장한 건이 보이는 기간으로
              }}
              editing={editingTx}
              onUpdate={async (t) => {
                await sync.transactions.update(t);
                setPickedPeriod(periodOfTx(t));
              }}
              onCancelEdit={() => {
                if (editingTx) backToRow(editingTx.id);
                setEditingTx(null);
              }}
            />
          </>
        )}
        {ready && tab === '할부' && (
          <>
            <InstallmentForm
              readOnly={readOnly}
              cards={labels.cards}
              categories={labels.categories}
              onAdd={sync.installments.add}
              editing={editingInst}
              onUpdate={sync.installments.update}
              onCancelEdit={() => {
                if (editingInst) backToRow(editingInst.id);
                setEditingInst(null);
              }}
            />
          </>
        )}
        {ready && tab === '고정지출' && (
          <>
            <FixedExpenseForm
              readOnly={readOnly}
              cards={labels.cards}
              period={period}
              onAdd={sync.fixedExpenses.add}
              editing={editingFixed}
              onUpdate={sync.fixedExpenses.update}
              onCancelEdit={() => {
                if (editingFixed) backToRow(editingFixed.id);
                setEditingFixed(null);
              }}
            />
          </>
        )}
      </div>

      {/* 탭별 목록. 수정 버튼 → onEdit로 위 폼에 넘김, 드래그 순서 변경 → onReorder로 바뀐 줄만 저장 */}
      {isEmpty && <EmptyLedger readOnly={readOnly} />}
      {ready && !isEmpty && tab === '일시불' && (
        <>
          <EntryList
            labels={labels}
            transactions={transactions}
            onEdit={setEditingTx}
            readOnly={readOnly}
            onUpdate={(t) => attempt(sync.transactions.update(t))}
            onReorder={(changed) => attempt(sync.transactions.updateMany(changed))}
            editingId={editingTx?.id}
            onRemove={(id) => {
              if (editingTx?.id === id) setEditingTx(null);
              attempt(sync.transactions.remove(id));
            }}
          />
        </>
      )}
      {ready && !isEmpty && tab === '할부' && (
        <>
          <InstallmentList
            labels={labels}
            rows={installments}
            period={period}
            onEdit={setEditingInst}
            readOnly={readOnly}
            onUpdate={(t) => attempt(sync.installments.update(t))}
            onReorder={(changed) => attempt(sync.installments.updateMany(changed))}
            editingId={editingInst?.id}
            onRemove={(id) => {
              if (editingInst?.id === id) setEditingInst(null);
              attempt(sync.installments.remove(id));
            }}
          />
        </>
      )}
      {ready && !isEmpty && tab === '고정지출' && (
        <>
          <FixedExpenseList
            cards={labels.cards}
            period={period}
            rows={fixed}
            onEdit={setEditingFixed}
            editingId={editingFixed?.id}
            readOnly={readOnly}
            onUpdate={(t) => attempt(sync.fixedExpenses.update(t))}
            onReorder={(changed) => attempt(sync.fixedExpenses.updateMany(changed))}
            onRemove={(id) => {
              if (editingFixed?.id === id) setEditingFixed(null);
              attempt(sync.fixedExpenses.remove(id));
            }}
          />
        </>
      )}
      <ErrorToast message={toast} onClose={() => setToast('')} />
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
  // ref 대신 상태로 들고 있다: 가져오기 화면처럼 나중에 나타나도 그때부터 재기 시작하게
  const [el, stickyRef] = useState<HTMLDivElement | null>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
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
  }, [el]);
  return { stickyRef, stuck };
}
