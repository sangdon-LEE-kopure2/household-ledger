/**
 * localStorage(브라우저 안 저장 공간)를 쓰는 저장소 구현.
 *
 * 저장 위치(키 이름)
 *   household-ledger:v3:profiles          사용자 목록 (이름, 기간 기준, 카드·카테고리)
 *   household-ledger:v3:tx:<사용자id>     일시불 내역 배열
 *   household-ledger:v3:inst:<사용자id>   할부 배열
 *   household-ledger:v3:fixed:<사용자id>  고정지출 배열
 *   household-ledger:v3:currentProfile    마지막으로 고른 사용자 id
 *
 * 데이터는 이 브라우저에만 있다. 다른 PC·브라우저와는 공유되지 않으니
 * 옮기거나 백업할 때는 "내보내기/가져오기"(JSON 파일)를 쓴다.
 */
import {
  isPrepaidNote,
  makeSampleData,
  newId,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';
import type { LedgerStore, Profile } from './types';

// v3: 저장 모양이 크게 바뀔 때 숫자를 올려 옛 데이터와 섞이지 않게 한다
const PREFIX = 'household-ledger:v3';
const PROFILES_KEY = `${PREFIX}:profiles`;

// 내역 종류: 일시불(tx) / 할부(inst) / 고정지출(fixed)
type Kind = 'tx' | 'inst' | 'fixed';
const dataKey = (kind: Kind, profileId: string) => `${PREFIX}:${kind}:${profileId}`;

// JSON으로 저장된 값을 읽는다. 없거나 깨졌으면 fallback (앱이 멈추지 않게)
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

// 값을 JSON 글자로 바꿔 저장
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
// 종류별로 같은 4가지 동작(목록·추가·수정·삭제)을 만들어 주는 공장 함수.
// 매번 전체 배열을 읽고 → 바꾸고 → 통째로 다시 쓴다 (개인 가계부 규모라 충분히 빠름).
// async지만 안에서는 바로 끝나므로(동기), 연달아 불러도 서로 덮어쓰지 않는다.
function collection<T extends { id: string }>(kind: Kind) {
  const get = (pid: string) => read<T[]>(dataKey(kind, pid), []).map((t) => dropNote(kind, t));
  return {
    async list(pid: string) {
      return get(pid);
    },
    // 새 항목에 id를 붙여 뒤에 추가하고, 붙인 id까지 들어간 항목을 돌려준다
    async add(pid: string, items: Omit<T, 'id'>[]) {
      const added = items.map((t) => ({ ...t, id: newId() }) as T);
      write(dataKey(kind, pid), [...get(pid), ...added]);
      return added;
    },
    // 같은 id 항목을 통째로 바꾼다
    async update(pid: string, item: T) {
      write(
        dataKey(kind, pid),
        get(pid).map((t) => (t.id === item.id ? item : t)),
      );
    },
    // 같은 id 항목을 뺀다
    async remove(pid: string, id: string) {
      write(
        dataKey(kind, pid),
        get(pid).filter((t) => t.id !== id),
      );
    },
  };
}

// 종류별 저장 도구
const tx = collection<Transaction>('tx');
const inst = collection<Installment>('inst');
const fixed = collection<FixedExpense>('fixed');

/** 첫 실행이면 샘플 데이터가 든 "샘플" 프로필을 만든다. */
async function ensureInitialized(): Promise<Profile[]> {
  const profiles = read<Profile[] | null>(PROFILES_KEY, null);
  if (profiles) return profiles;
  // 프로필이 하나도 없을 때(처음 연 브라우저)만 실행된다. 샘플 데이터는 shared/data/sampleData.ts
  const sample: Profile = { id: newId(), name: '샘플' };
  write(PROFILES_KEY, [sample]);
  const data = makeSampleData();
  await tx.add(sample.id, data.transactions);
  await inst.add(sample.id, data.installments);
  await fixed.add(sample.id, data.fixedExpenses);
  return [sample];
}

// LedgerStore 약속(types.ts)을 localStorage로 채운 실제 구현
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

  // 카드·카테고리 이름 바꾸기: 그 이름을 쓰는 모든 내역도 같이 바꾼다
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

  // 위에서 만든 collection 함수들을 약속된 이름에 연결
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
