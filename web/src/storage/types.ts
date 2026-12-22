import type {
  PeriodSettings,
  FixedExpense,
  Installment,
  LabelRenames,
  LabelSettings,
  NewFixedExpense,
  NewInstallment,
  NewTransaction,
  Transaction,
} from '@household-ledger/shared';

export interface Profile {
  id: string;
  name: string;
  /** 이 사용자의 기간 기준 (없으면 달력 월) */
  period?: PeriodSettings;
  /** 이 사용자의 카드·카테고리 목록 (없으면 기본 목록) */
  labels?: LabelSettings;
}

/**
 * 저장소 인터페이스. 지금은 localStorage 구현(localStore)을 쓰고,
 * API로 옮길 때 같은 인터페이스로 apiStore를 만들어 갈아끼운다.
 * (로그인 후에는 Profile이 로그인한 사용자가 된다)
 */
export interface LedgerStore {
  listProfiles(): Promise<Profile[]>;
  createProfile(name: string): Promise<Profile>;
  updateProfile(profile: Profile): Promise<void>;
  /** 카드·카테고리 이름을 바꾸면 이미 입력한 내역의 이름도 같이 바꾼다 */
  renameLabels(profileId: string, renames: LabelRenames): Promise<void>;

  listTransactions(profileId: string): Promise<Transaction[]>;
  addTransactions(profileId: string, items: NewTransaction[]): Promise<Transaction[]>;
  updateTransaction(profileId: string, item: Transaction): Promise<void>;
  removeTransaction(profileId: string, id: string): Promise<void>;

  listInstallments(profileId: string): Promise<Installment[]>;
  addInstallments(profileId: string, items: NewInstallment[]): Promise<Installment[]>;
  updateInstallment(profileId: string, item: Installment): Promise<void>;
  removeInstallment(profileId: string, id: string): Promise<void>;

  listFixedExpenses(profileId: string): Promise<FixedExpense[]>;
  addFixedExpenses(profileId: string, items: NewFixedExpense[]): Promise<FixedExpense[]>;
  updateFixedExpense(profileId: string, item: FixedExpense): Promise<void>;
  removeFixedExpense(profileId: string, id: string): Promise<void>;
}
