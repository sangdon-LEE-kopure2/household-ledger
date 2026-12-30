/**
 * 로그인이 생기기 전에 이 브라우저(localStorage)에 저장해 둔 가계부를 읽는다. [읽기 전용]
 * 계정으로 옮길지 묻는 화면(BrowserDataImport)에서만 쓴다. 옮긴 뒤에도 원본은 지우지 않는다.
 *
 * 저장 위치(키 이름)
 *   household-ledger:v3:profiles                     예전 "사용자" 목록 (이름, 기간 기준, 카드·카테고리)
 *   household-ledger:v3:tx|inst|fixed:<사용자id>      일시불·할부·고정지출 배열
 *   household-ledger:v3:imported                     계정으로 옮긴 사용자 id 목록 (다시 묻지 않기)
 *   household-ledger:v3:importDismissed              "다시 묻지 않기"를 누른 계정 id 목록
 */
import { makeSampleData, type LabelSettings, type PeriodSettings } from '@household-ledger/shared';

const PREFIX = 'household-ledger:v3';
const IMPORTED_KEY = `${PREFIX}:imported`;
const DISMISSED_KEY = `${PREFIX}:importDismissed`;

/** 예전 "사용자" 하나의 가계부 */
export interface BrowserLedger {
  id: string;
  name: string;
  period?: PeriodSettings;
  labels?: LabelSettings;
  /** POST /import에 그대로 보내는 내용. 모양 검사와 예전 비고(note) 정리는 서버가 한다 */
  file: { transactions: unknown[]; installments: unknown[]; fixedExpenses: unknown[] };
}

// 없거나 깨진 값이면 fallback (앱이 멈추지 않게)
function read<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback;
  } catch {
    return fallback;
  }
}
const readList = (key: string): unknown[] => {
  const v = read<unknown>(key, []);
  return Array.isArray(v) ? v : [];
};

/** 첫 실행 때 자동으로 들어가던 샘플만 있으면 옮길 필요가 없다 */
function isSampleOnly(file: BrowserLedger['file']): boolean {
  const places = (f: BrowserLedger['file']) =>
    [...f.transactions, ...f.installments, ...f.fixedExpenses].map((t) => (t as { place?: unknown })?.place);
  const samples = new Set<unknown>(places(makeSampleData()));
  return places(file).every((p) => samples.has(p));
}

/** 이 계정에 옮길 수 있는 가계부들. 비었거나, 샘플뿐이거나, 이미 옮긴 것은 뺀다 */
export function findBrowserLedgers(accountId: string): BrowserLedger[] {
  if (readList(DISMISSED_KEY).includes(accountId)) return [];
  const imported = readList(IMPORTED_KEY);
  return (readList(`${PREFIX}:profiles`) as Omit<BrowserLedger, 'file'>[])
    .filter((p) => p?.id && !imported.includes(p.id))
    .map(({ id, name, period, labels }) => ({
      id,
      name,
      period,
      labels,
      file: {
        transactions: readList(`${PREFIX}:tx:${id}`),
        installments: readList(`${PREFIX}:inst:${id}`),
        fixedExpenses: readList(`${PREFIX}:fixed:${id}`),
      },
    }))
    .filter(({ file }) => !isSampleOnly(file));
}

const remember = (key: string, id: string) =>
  localStorage.setItem(key, JSON.stringify([...new Set([...readList(key), id])]));

/** 옮긴 가계부는 어느 계정에서도 다시 묻지 않는다 */
export const markImported = (ledgerId: string) => remember(IMPORTED_KEY, ledgerId);
/** 이 계정에서는 다시 묻지 않는다 */
export const dismissImport = (accountId: string) => remember(DISMISSED_KEY, accountId);
