/**
 * API 서버에 저장하는 LedgerStore 구현.
 * 어느 계정 것인지는 토큰으로만 정해진다 (사용자 id를 보내지 않는다).
 */
import type { FixedExpense, Installment, Transaction } from '@household-ledger/shared';
import type { Api } from '../api/client';
import type { Collection, LedgerStore } from './types';

/**
 * 수정(PATCH)은 보낸 칸만 바뀐다. 화면에서 "없앤" 값(선결제 해제 등)은 칸이 아예 빠져 있으므로,
 * 비었다는 값을 채워서 보내야 서버에서도 지워진다. blanks가 그 빈 값들이다.
 */
function collection<T extends { id: string }>(api: Api, path: string, blanks: object): Collection<T> {
  return {
    list: () => api.get<T[]>(path),
    add: (item) => api.post<T>(path, item),
    update: async ({ id, ...item }) => {
      await api.patch(`${path}/${id}`, { ...blanks, ...item });
    },
    remove: async (id) => {
      await api.delete(`${path}/${id}`);
    },
  };
}

export const createApiStore = (api: Api): LedgerStore => ({
  transactions: collection<Transaction>(api, '/transactions', { prepaid: false }),
  installments: collection<Installment>(api, '/installments', { prepaidPeriods: [] }),
  fixedExpenses: collection<FixedExpense>(api, '/fixed-expenses', {
    prepaidPeriods: [],
    endPeriod: null,
    amountByPeriod: {},
  }),
  savePeriod: async (period) => {
    await api.patch('/me/settings', period);
  },
  saveLabels: async (labels, renames) => {
    await api.put('/me/labels', { ...labels, renames });
  },
  importFile: (file) => api.post('/import', file),
});
