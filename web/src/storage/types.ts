/**
 * 저장소가 지켜야 할 약속(인터페이스). 지금 구현은 apiStore(서버) 하나다.
 * 화면과 훅은 이 모양만 알고, 주소나 HTTP는 모른다.
 */
import type {
  FixedExpense,
  Installment,
  LabelRenames,
  LabelSettings,
  PeriodSettings,
  Transaction,
} from '@household-ledger/shared';

/** 한 종류의 내역(일시불·할부·고정지출)에 할 수 있는 일 */
export interface Collection<T extends { id: string }> {
  list(): Promise<T[]>;
  /** 저장하고, id가 붙은 항목을 돌려준다 */
  add(item: Omit<T, 'id'>): Promise<T>;
  /** 같은 id 항목을 통째로 바꾼다 */
  update(item: T): Promise<void>;
  remove(id: string): Promise<void>;
}

/** 가져오기 결과. 이미 있는 항목은 건너뛰고(skipped), 형식이 틀린 항목은 errors에 이유가 온다 */
export interface ImportResult {
  added: { transactions: number; installments: number; fixedExpenses: number };
  /** 목록에 없어서 회색으로 새로 추가한 이름 */
  addedLabels: { cards: string[]; categories: string[] };
  skipped: number;
  errors: string[];
}

export interface LedgerStore {
  transactions: Collection<Transaction>;
  installments: Collection<Installment>;
  fixedExpenses: Collection<FixedExpense>;
  /** 기간 설정 저장 */
  savePeriod(period: PeriodSettings): Promise<void>;
  /** 카드·카테고리 목록 저장. 이름을 바꾸면(renames) 이미 입력한 내역의 이름도 같이 바뀐다 */
  saveLabels(labels: LabelSettings, renames?: LabelRenames): Promise<void>;
  /** JSON 가져오기. 전부 저장되거나, 실패하면 아무것도 저장되지 않는다 */
  importFile(file: unknown): Promise<ImportResult>;
}
