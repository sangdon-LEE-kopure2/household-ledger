/**
 * 저장소가 지켜야 할 약속(인터페이스)과 사용자(Profile) 모양.
 * 모든 함수가 Promise를 돌려주는 이유: 지금은 localStorage라 즉시 끝나지만,
 * 서버(API)로 바꾸면 네트워크를 기다려야 하므로 처음부터 비동기 모양으로 맞춰 둔다.
 */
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
  // 사용자(프로필): 목록 읽기, 새로 만들기, 설정(기간·카드·카테고리) 저장
  listProfiles(): Promise<Profile[]>;
  createProfile(name: string): Promise<Profile>;
  updateProfile(profile: Profile): Promise<void>;
  /** 카드·카테고리 이름을 바꾸면 이미 입력한 내역의 이름도 같이 바꾼다 */
  renameLabels(profileId: string, renames: LabelRenames): Promise<void>;

  // 일시불 내역: 목록 / 여러 건 추가(가져오기·캡처용) / 한 건 수정 / 삭제
  listTransactions(profileId: string): Promise<Transaction[]>;
  addTransactions(profileId: string, items: NewTransaction[]): Promise<Transaction[]>;
  updateTransaction(profileId: string, item: Transaction): Promise<void>;
  removeTransaction(profileId: string, id: string): Promise<void>;

  // 할부: 같은 모양
  listInstallments(profileId: string): Promise<Installment[]>;
  addInstallments(profileId: string, items: NewInstallment[]): Promise<Installment[]>;
  updateInstallment(profileId: string, item: Installment): Promise<void>;
  removeInstallment(profileId: string, id: string): Promise<void>;

  // 고정지출: 같은 모양
  listFixedExpenses(profileId: string): Promise<FixedExpense[]>;
  addFixedExpenses(profileId: string, items: NewFixedExpense[]): Promise<FixedExpense[]>;
  updateFixedExpense(profileId: string, item: FixedExpense): Promise<void>;
  removeFixedExpense(profileId: string, id: string): Promise<void>;
}
