/**
 * 화면에 보이는 내역과 서버를 맞추는 곳 (React와 상관없는 순수 코드, test/ledgerSync.test.ts).
 *
 * - 추가: 서버가 저장한 뒤에 화면에 넣는다. 실패하면 폼이 입력값을 그대로 들고 있다.
 * - 수정·삭제·순서: 화면을 먼저 바꾸고 서버에 보낸다. 실패하면 그 항목만 원래대로 되돌린다.
 * - 쓰기는 한 번에 하나씩 순서대로 보낸다. 체크를 빠르게 켰다 꺼도 마지막에 누른 상태가 서버에 남는다.
 * 실패는 항상 부른 쪽에도 알린다 (Promise 실패) → 화면이 오류를 보여 준다.
 */
import type { FixedExpense, Installment, Transaction } from '@household-ledger/shared';
import type { Collection, LedgerStore } from './types';

export interface LedgerData {
  transactions: Transaction[];
  installments: Installment[];
  fixedExpenses: FixedExpense[];
}

export type LedgerSync = ReturnType<typeof createLedgerSync>;

export function createLedgerSync(store: LedgerStore) {
  let data: LedgerData = { transactions: [], installments: [], fixedExpenses: [] };
  const listeners = new Set<() => void>();
  const set = (next: LedgerData) => {
    data = next;
    listeners.forEach((l) => l());
  };

  // 쓰기 줄 세우기. writes는 지금까지 시작한 쓰기 수, pending은 아직 안 끝난 수
  let tail: Promise<unknown> = Promise.resolve();
  let pending = 0;
  let writes = 0;
  const write = <R>(job: () => Promise<R>): Promise<R> => {
    pending++;
    writes++;
    const run = tail.then(job).finally(() => pending--);
    tail = run.catch(() => {});
    return run;
  };

  const load = async () => {
    const [transactions, installments, fixedExpenses] = await Promise.all([
      store.transactions.list(),
      store.installments.list(),
      store.fixedExpenses.list(),
    ]);
    return { transactions, installments, fixedExpenses };
  };

  /** 서버에서 전부 다시 읽는다 */
  const reload = async () => set(await load());

  /**
   * 실패한 뒤 서버와 다시 맞춘다. 다른 창에서 지운 항목이나, 답은 못 받았지만 저장은 된 항목을 바로잡는다.
   * 읽는 사이에 새로 바꾼 것이 있으면 덮어쓰지 않게 버린다. 이것까지 실패하면 되돌린 화면을 그대로 둔다.
   */
  const resync = async () => {
    if (pending) return;
    const started = writes;
    const fresh = await load().catch(() => null);
    if (fresh && writes === started) set(fresh);
  };

  function kind<K extends keyof LedgerData>(key: K, api: Collection<LedgerData[K][number]>) {
    type T = LedgerData[K][number];
    const list = () => data[key] as T[];
    const setList = (next: T[]) => set({ ...data, [key]: next });

    /** 여러 항목을 한꺼번에 바꾼다 (순서 바꾸기). 화면은 바로, 서버에는 하나씩 */
    const updateMany = async (items: T[]) => {
      const before = new Map(list().map((t) => [t.id, t]));
      const after = new Map(items.map((t) => [t.id, t]));
      setList(list().map((t) => after.get(t.id) ?? t));
      try {
        await write(async () => {
          for (const t of items) await api.update(t);
        });
      } catch (e) {
        // 그 사이 같은 항목을 또 바꿨으면(다른 객체) 나중 것을 살려 둔다
        setList(list().map((t) => (after.get(t.id) === t ? (before.get(t.id) ?? t) : t)));
        void resync();
        throw e;
      }
    };

    return {
      add: async (item: Omit<T, 'id'>) => {
        try {
          const added = await write(() => api.add(item));
          setList([...list(), added]);
        } catch (e) {
          void resync();
          throw e;
        }
      },
      update: (item: T) => updateMany([item]),
      updateMany,
      remove: async (id: string) => {
        const index = list().findIndex((t) => t.id === id);
        if (index < 0) return;
        const removed = list()[index];
        setList(list().filter((t) => t.id !== id));
        try {
          await write(() => api.remove(id));
        } catch (e) {
          if (!list().some((t) => t.id === id))
            setList([...list().slice(0, index), removed, ...list().slice(index)]);
          void resync();
          throw e;
        }
      },
    };
  }

  return {
    getData: () => data,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    reload,
    /** 내역 말고 다른 쓰기(이름 바꾸기·가져오기)도 같은 줄에 세운다: 앞선 쓰기가 끝난 뒤에 보낸다 */
    write,
    transactions: kind('transactions', store.transactions),
    installments: kind('installments', store.installments),
    fixedExpenses: kind('fixedExpenses', store.fixedExpenses),
  };
}
