import { describe, expect, it } from 'vitest';
import type { Transaction } from '@household-ledger/shared';
import { createLedgerSync } from '../src/storage/ledgerSync';
import type { Collection, LedgerStore } from '../src/storage/types';

const tx = (id: string, patch: Partial<Transaction> = {}): Transaction => ({
  id,
  date: '2026-12-18',
  place: `테스트${id}`,
  amount: 1000,
  card: '국민',
  category: '식비',
  content: '',
  ...patch,
});

/** 메모리에 저장하는 가짜 서버. fail에 넣은 동작은 실패한다 */
function fakeServer(initial: Transaction[]) {
  const server = { rows: initial, fail: new Set<string>(), offline: false, log: [] as string[] };
  const check = async (action: string) => {
    await Promise.resolve();
    server.log.push(action);
    // fail은 한 번만 실패한다
    if (server.offline || server.fail.delete(action)) throw new Error(action);
  };
  const transactions: Collection<Transaction> = {
    list: async () => {
      if (server.offline) throw new Error('offline');
      return [...server.rows];
    },
    add: async (item) => {
      await check('add');
      const row = { ...item, id: `new${server.rows.length}` };
      server.rows = [...server.rows, row];
      return row;
    },
    update: async (item) => {
      await check(`update ${item.id}`);
      server.rows = server.rows.map((r) => (r.id === item.id ? item : r));
    },
    remove: async (id) => {
      await check(`remove ${id}`);
      server.rows = server.rows.filter((r) => r.id !== id);
    },
  };
  const none = { list: async () => [] } as unknown as Collection<never>;
  const store = { transactions, installments: none, fixedExpenses: none } as unknown as LedgerStore;
  return { server, sync: createLedgerSync(store) };
}
const settle = () => new Promise((r) => setTimeout(r, 5));

describe('ledgerSync', () => {
  it('수정은 바로 보이고, 실패하면 되돌리고 오류를 알린다', async () => {
    const { server, sync } = fakeServer([tx('a'), tx('b')]);
    await sync.reload();
    server.offline = true;
    const job = sync.transactions.update(tx('a', { prepaid: true }));
    expect(sync.getData().transactions[0].prepaid).toBe(true);
    await expect(job).rejects.toThrow();
    await settle();
    expect(sync.getData().transactions).toEqual([tx('a'), tx('b')]);
  });

  it('삭제가 실패하면 원래 자리에 다시 나온다', async () => {
    const { server, sync } = fakeServer([tx('a'), tx('b'), tx('c')]);
    await sync.reload();
    server.offline = true;
    const job = sync.transactions.remove('b');
    expect(sync.getData().transactions.map((t) => t.id)).toEqual(['a', 'c']);
    await expect(job).rejects.toThrow();
    await settle();
    expect(sync.getData().transactions.map((t) => t.id)).toEqual(['a', 'b', 'c']);
  });

  it('추가는 서버가 저장한 뒤에 보이고, 실패하면 들어가지 않는다', async () => {
    const { server, sync } = fakeServer([]);
    server.fail.add('add');
    await expect(sync.transactions.add(tx('x'))).rejects.toThrow();
    expect(sync.getData().transactions).toEqual([]);
    await sync.transactions.add(tx('x'));
    expect(sync.getData().transactions.map((t) => t.id)).toEqual(['new0']);
  });

  it('빠르게 켰다 끄면 순서대로 보내고, 마지막 상태가 남는다', async () => {
    const { server, sync } = fakeServer([tx('a')]);
    await sync.reload();
    await Promise.all([
      sync.transactions.update(tx('a', { prepaid: true })),
      sync.transactions.update(tx('a', { prepaid: false })),
    ]);
    expect(server.rows[0].prepaid).toBe(false);
    expect(sync.getData().transactions[0].prepaid).toBe(false);
  });

  it('앞 수정만 실패하면 그 뒤에 한 수정은 살아 있다', async () => {
    const { server, sync } = fakeServer([tx('a')]);
    await sync.reload();
    server.fail.add('update a');
    const first = sync.transactions.update(tx('a', { amount: 1 }));
    const second = sync.transactions.update(tx('a', { amount: 2 }));
    await expect(first).rejects.toThrow('update a');
    await second;
    await settle();
    expect(server.rows[0].amount).toBe(2);
    expect(sync.getData().transactions[0].amount).toBe(2);
  });

  it('순서 바꾸기가 도중에 실패하면 서버에 남은 상태로 맞춘다', async () => {
    const { server, sync } = fakeServer([tx('a'), tx('b')]);
    await sync.reload();
    server.fail.add('update b');
    await expect(
      sync.transactions.updateMany([tx('a', { order: 1 }), tx('b', { order: 0 })]),
    ).rejects.toThrow();
    await settle();
    expect(sync.getData().transactions).toEqual(server.rows);
    expect(server.rows.map((r) => r.order)).toEqual([1, undefined]);
  });
});
