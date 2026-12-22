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

  useEffect(() => {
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

  const pid = () => {
    if (!profileId) throw new Error('사용자가 선택되지 않았어요.');
    return profileId;
  };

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

  return {
    transactions,
    installments,
    fixedExpenses,
    addTransaction: (t: NewTransaction) => addTransactions([t]),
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
    importFile: async (data: LedgerFile) => {
      await addTransactions(data.transactions);
      await addInstallments(data.installments);
      await addFixedExpenses(data.fixedExpenses);
    },
  };
}
