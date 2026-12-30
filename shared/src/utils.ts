/**
 * 날짜·금액 글자 만들기 같은 작은 도구들. 시간대 문제를 피하려고 날짜는 항상 '내 PC 시간' 기준 YYYY-MM-DD 글자로 다룬다.
 */
const pad = (n: number) => String(n).padStart(2, '0');

// Date → 'YYYY-MM-DD' (toISOString은 UTC라 한국 시간 새벽에 하루 밀리므로 직접 만든다)
export function toDateString(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// 입력 폼의 기본 날짜 (매일 아침 전날 사용분을 넣으므로)
export function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return toDateString(d);
}

/** 이번 달 (YYYY-MM) */
export function currentMonth(): string {
  return toDateString(new Date()).slice(0, 7);
}

// '2026-12' + 1 → '2027-01' (Date가 13월을 다음 해 1월로 알아서 바꿔 준다)
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

/** 12345 → "12,345" */
export function formatAmount(n: number): string {
  return n.toLocaleString('ko-KR');
}

export function formatWon(n: number): string {
  return `${formatAmount(n)}원`;
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "2026-12-03" → "12/3 (목)" */
export function formatDateLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const w = WEEKDAYS[new Date(y, m - 1, d).getDay()];
  return `${m}/${d} (${w})`;
}

// 새 항목 id (브라우저·Node 모두 있는 무작위 UUID)
export function newId(): string {
  return crypto.randomUUID();
}

/** "2026-09-07" → "26.9.7" (연도가 다를 수 있는 구매일 표시용) */
export function formatDateLabelWithYear(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${String(y).slice(2)}.${m}.${d}`;
}

/** 기간 목록에 period가 있으면 빼고, 없으면 넣는다 (선결제 체크용) */
export function togglePeriod(list: string[] | undefined, period: string): string[] {
  const set = new Set(list ?? []);
  if (set.has(period)) set.delete(period);
  else set.add(period);
  return [...set].sort();
}
