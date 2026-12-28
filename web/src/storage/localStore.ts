import {
  isPrepaidNote,
  makeSampleData,
  newId,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';
import type { LedgerStore, Profile } from './types';

const PREFIX = 'household-ledger:v3';
const PROFILES_KEY = `${PREFIX}:profiles`;

type Kind = 'tx' | 'inst' | 'fixed';
const dataKey = (kind: Kind, profileId: string) => `${PREFIX}:${kind}:${profileId}`;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * 예전 데이터의 비고(note)를 없앤다. 일시불 비고가 "선결제"·"현금"이면 선결제로 바꾼다.
 * 읽을 때마다 정리하고, 다음에 저장할 때 정리된 모양으로 남는다.
 */
function dropNote<T>(kind: Kind, raw: T): T {
  if (!raw || typeof raw !== 'object' || !('note' in raw)) return raw;
  const { note, ...rest } = raw as T & { note?: unknown };
  if (kind === 'tx' && isPrepaidNote(note)) return { ...rest, prepaid: true } as T;
  return rest as T;
}

/** id가 있는 항목 목록을 다루는 작은 헬퍼 */
function collection<T extends { id: string }>(kind: Kind) {
  const get = (pid: string) => read<T[]>(dataKey(kind, pid), []).map((t) => dropNote(kind, t));
  return {
    async list(pid: string) {
      return get(pid);
    },
    async add(pid: string, items: Omit<T, 'id'>[]) {
      const added = items.map((t) => ({ ...t, id: newId() }) as T);
      write(dataKey(kind, pid), [...get(pid), ...added]);
      return added;
    },
    async update(pid: string, item: T) {
      write(
        dataKey(kind, pid),
        get(pid).map((t) => (t.id === item.id ? item : t)),
      );
    },
    async remove(pid: string, id: string) {
      write(
        dataKey(kind, pid),
        get(pid).filter((t) => t.id !== id),
      );
    },
  };
}

const tx = collection<Transaction>('tx');
const inst = collection<Installment>('inst');
const fixed = collection<FixedExpense>('fixed');

/** 첫 실행이면 샘플 데이터가 든 "샘플" 프로필을 만든다. */
async function ensureInitialized(): Promise<Profile[]> {
  const profiles = read<Profile[] | null>(PROFILES_KEY, null);
  if (profiles) return profiles;
  const sample: Profile = { id: newId(), name: '샘플' };
  write(PROFILES_KEY, [sample]);
  const data = makeSampleData();
  await tx.add(sample.id, data.transactions);
  await inst.add(sample.id, data.installments);
  await fixed.add(sample.id, data.fixedExpenses);
  return [sample];
}

export const localStore: LedgerStore = {
  listProfiles: ensureInitialized,

  async createProfile(name) {
    const profiles = await ensureInitialized();
    const profile: Profile = { id: newId(), name };
    write(PROFILES_KEY, [...profiles, profile]);
    return profile;
  },

  async updateProfile(profile) {
    const profiles = await ensureInitialized();
    write(
      PROFILES_KEY,
      profiles.map((p) => (p.id === profile.id ? profile : p)),
    );
  },

  async renameLabels(pid, renames) {
    const card = (n: string) => renames.cards?.[n] ?? n;
    const category = (n: string) => renames.categories?.[n] ?? n;
    // 동시에 바꾼다 (A↔B처럼 서로 바꿔도 맞게)
    write(
      dataKey('tx', pid),
      (await tx.list(pid)).map((t) => ({ ...t, card: card(t.card), category: category(t.category) })),
    );
    write(
      dataKey('inst', pid),
      (await inst.list(pid)).map((t) => ({ ...t, card: card(t.card), category: category(t.category) })),
    );
    write(
      dataKey('fixed', pid),
      (await fixed.list(pid)).map((t) => ({ ...t, method: card(t.method) })),
    );
  },

  listTransactions: tx.list,
  addTransactions: tx.add,
  updateTransaction: tx.update,
  removeTransaction: tx.remove,

  listInstallments: inst.list,
  addInstallments: inst.add,
  updateInstallment: inst.update,
  removeInstallment: inst.remove,

  listFixedExpenses: fixed.list,
  addFixedExpenses: fixed.add,
  updateFixedExpense: fixed.update,
  removeFixedExpense: fixed.remove,
};

/** 마지막으로 고른 프로필 (이 브라우저의 화면 설정) */
const CURRENT_KEY = `${PREFIX}:currentProfile`;
export const getLastProfileId = (): string | null => localStorage.getItem(CURRENT_KEY);
export const setLastProfileId = (id: string): void => localStorage.setItem(CURRENT_KEY, id);
