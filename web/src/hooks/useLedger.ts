/**
 * 고른 사용자의 내역(일시불·할부·고정지출)을 읽고 바꾸는 훅.
 *
 * 규칙: 먼저 저장소에 저장(await) → 성공하면 화면 상태(useState)도 같게 바꾼다.
 *       그래서 새로고침해도 화면과 저장 내용이 같다.
 * 여기 있는 목록은 "전체 기간"이다. 이번 기간만 고르는 건 App에서 shared 함수로 한다.
 */
import { useEffect, useState } from 'react';
import { store } from '../storage';
import type {
  LedgerFile,
  FixedExpense,
  Installment,
  LabelRenames,
  NewFixedExpense,
  NewInstallment,
  NewTransaction,
  Transaction,
} from '@household-ledger/shared';

/** 고른 사용자의 일시불·할부·고정지출 */
export function useLedger(profileId: string | null) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [fixedExpenses, setFixedExpenses] = useState<FixedExpense[]>([]);

  // 사용자가 바뀔 때마다 그 사용자의 내역을 다시 읽는다
  useEffect(() => {
    // 빠르게 사용자를 바꾸면 이전 사용자의 읽기 결과가 늦게 도착할 수 있다.
    // cancelled 표시로 늦게 온 옛 결과는 버린다.
    let cancelled = false;
    setTransactions([]);
    setInstallments([]);
    setFixedExpenses([]);
    if (profileId) {
      Promise.all([
        store.listTransactions(profileId),
        store.listInstallments(profileId),
        store.listFixedExpenses(profileId),
      ]).then(([t, i, f]) => {
        if (cancelled) return;
        setTransactions(t);
        setInstallments(i);
        setFixedExpenses(f);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [profileId]);

  // 사용자 없이 저장하려 하면 바로 오류 (실수 방지)
  const pid = () => {
    if (!profileId) throw new Error('사용자가 선택되지 않았어요.');
    return profileId;
  };

  // 여러 건 추가 (가져오기·캡처 저장). 한 건 추가도 이 함수를 쓴다
  const addTransactions = async (items: NewTransaction[]) => {
    if (!items.length) return;
    const added = await store.addTransactions(pid(), items);
    setTransactions((prev) => [...prev, ...added]);
  };

  const addInstallments = async (items: NewInstallment[]) => {
    if (!items.length) return;
    const added = await store.addInstallments(pid(), items);
    setInstallments((prev) => [...prev, ...added]);
  };

  const addFixedExpenses = async (items: NewFixedExpense[]) => {
    if (!items.length) return;
    const added = await store.addFixedExpenses(pid(), items);
    setFixedExpenses((prev) => [...prev, ...added]);
  };

  // 화면에서 쓸 값과 함수들
  return {
    transactions,
    installments,
    fixedExpenses,
    addTransaction: (t: NewTransaction) => addTransactions([t]),
    addTransactions,
    removeTransaction: async (id: string) => {
      await store.removeTransaction(pid(), id);
      setTransactions((prev) => prev.filter((t) => t.id !== id));
    },
    updateTransaction: async (item: Transaction) => {
      await store.updateTransaction(pid(), item);
      setTransactions((prev) => prev.map((t) => (t.id === item.id ? item : t)));
    },
    addInstallment: (t: NewInstallment) => addInstallments([t]),
    updateInstallment: async (item: Installment) => {
      await store.updateInstallment(pid(), item);
      setInstallments((prev) => prev.map((t) => (t.id === item.id ? item : t)));
    },
    removeInstallment: async (id: string) => {
      await store.removeInstallment(pid(), id);
      setInstallments((prev) => prev.filter((t) => t.id !== id));
    },
    addFixedExpense: (t: NewFixedExpense) => addFixedExpenses([t]),
    updateFixedExpense: async (item: FixedExpense) => {
      await store.updateFixedExpense(pid(), item);
      setFixedExpenses((prev) => prev.map((t) => (t.id === item.id ? item : t)));
    },
    removeFixedExpense: async (id: string) => {
      await store.removeFixedExpense(pid(), id);
      setFixedExpenses((prev) => prev.filter((t) => t.id !== id));
    },
    // 카드·카테고리 이름 변경을 저장소와 화면 목록 모두에 반영 (바뀐 게 없으면 아무것도 안 함)
    renameLabels: async (renames: LabelRenames) => {
      const cards = renames.cards ?? {};
      const cats = renames.categories ?? {};
      if (!Object.keys(cards).length && !Object.keys(cats).length) return;
      await store.renameLabels(pid(), renames);
      const card = (n: string) => cards[n] ?? n;
      const category = (n: string) => cats[n] ?? n;
      setTransactions((prev) =>
        prev.map((t) => ({ ...t, card: card(t.card), category: category(t.category) })),
      );
      setInstallments((prev) =>
        prev.map((t) => ({ ...t, card: card(t.card), category: category(t.category) })),
      );
      setFixedExpenses((prev) => prev.map((t) => ({ ...t, method: card(t.method) })));
    },
    // JSON 파일 가져오기: 세 종류를 차례로 추가 (기존 내역은 그대로 두고 덧붙인다)
    importFile: async (data: LedgerFile) => {
      await addTransactions(data.transactions);
      await addInstallments(data.installments);
      await addFixedExpenses(data.fixedExpenses);
    },
  };
}
