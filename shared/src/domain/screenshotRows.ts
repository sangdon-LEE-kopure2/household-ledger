import type { NewTransaction } from '../types.js';
import { toDateString } from '../utils.js';

/**
 * 캡처로 가져오기 (토스 "○월에 쓴 돈" 같은 결제 내역 화면).
 * 지금은 화면(web)이 브라우저 안에서 무료 OCR로 글자를 읽고, 여기서 그 글자를 줄 목록으로 바꾼다.
 * api/src/ai/ 의 AI(Claude) 읽기는 나중에 상용화할 때 쓰려고 남겨 둔 것 (키가 없으면 꺼져 있음).
 * 화면에는 년도가 없어서 월·일만 읽고, 년도는 기준 날짜(오늘)로 정한다.
 */
export interface ScreenshotRawRow {
  month: number;
  day: number;
  place: string;
  amount: number;
  /** 화면에 적힌 카드·결제수단 글자 그대로 (예: "네이버 현대카드") */
  cardText: string;
  /** (AI로 읽을 때만) AI가 고른 내 카드·카테고리 이름. 목록에 없으면 무시한다 */
  card?: string | null;
  category?: string | null;
}

/** 미리보기 표에 올릴 한 줄. 카드·카테고리가 비어 있으면 사용자가 골라야 저장된다 */
export interface ScreenshotRow extends Omit<NewTransaction, 'card' | 'category'> {
  card: string | null;
  category: string | null;
  cardText: string;
  /** 카드가 아니라 계좌에서 나간 결제 (일시불이 아니라서 처음엔 저장 체크를 빼 둔다) */
  account: boolean;
}

/**
 * 월·일에 년도를 붙인다. 기준 날짜(보통 오늘)보다 한 달 넘게 미래가 되면 작년으로 본다.
 * 예: 기준 2027-01-05에 12월 28일 → 2026-12-28, 1월 3일 → 2027-01-03
 */
export function inferDate(month: number, day: number, ref: string): string | null {
  if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1) return null;
  const [ry, rm] = ref.split('-').map(Number);
  const year = month > rm + 1 ? ry - 1 : month < rm - 10 ? ry + 1 : ry;
  const last = new Date(year, month, 0).getDate();
  if (day > last) return null;
  return toDateString(new Date(year, month - 1, day));
}

const squash = (s: string) => s.replace(/\s+/g, '').replace(/카드$/, '').toLowerCase();

/**
 * 화면의 이름을 내 목록 이름에 맞춘다. 정확히 같으면 그것, 아니면 한쪽이 다른 쪽을 포함하는 이름이
 * 딱 하나일 때만 고른다 ("KB국민카드" → "국민"). 여러 개면 모른다(null).
 */
export function matchLabel(text: string | null | undefined, names: readonly string[]): string | null {
  if (!text) return null;
  if (names.includes(text)) return text;
  const t = squash(text);
  if (!t) return null;
  const exact = names.filter((n) => squash(n) === t);
  if (exact.length === 1) return exact[0];
  const partial = names.filter((n) => {
    const s = squash(n);
    return s.length > 0 && (t.includes(s) || s.includes(t));
  });
  return partial.length === 1 ? partial[0] : null;
}

// ── OCR 글자 → 줄 목록 ─────────────────────────────────────────

const WEEKDAY = '[월화수목금토일]요일';
/** "12월 27일", "27일 토요일", "12.27" 같은 날짜 머리글 */
const HEADER_MD = /^(\d{1,2})월(\d{1,2})일/;
// OCR이 "25일 목요일"을 "2521 특요일"처럼 읽기도 해서 "일" 자리의 21·9와 요일 앞 글자 하나는 너그럽게
const HEADER_D = new RegExp(`^(\\d{1,2})(?:일(?:${WEEKDAY})?|(?:일|21|9)?[가-힣]요일)$`);
/** "12월에 쓴 돈" 같은 제목 (월 알아내기용) */
const TITLE_MONTH = /(\d{1,2})월에?(쓴|쓴돈|지출|사용)/;
/** 줄 끝 금액: "-79,650원", "4,500원", "30100원". OCR이 "원"을 "월·워·¢"로 읽기도 한다 */
const AMOUNT_END = /([+-]?)\s*(\d{1,3}(?:[,.]\d{3})+|\d{3,})\s*[원월워¢]\S{0,2}\s*$/;

/** 줄 앞의 아이콘 부스러기("®", "@", "(93", "Fs" 같은 것)를 떼어 낸다 */
function cleanPlace(s: string): string {
  const tokens = s.trim().split(/\s+/);
  while (tokens.length > 1) {
    const t = tokens[0];
    const junk =
      /^[^가-힣A-Za-z0-9]+$/.test(t) || // 기호뿐
      /^[([{<]?\d{1,3}[)\]}>]?$/.test(t) || // "(93", "080"
      (/^[A-Za-z]{1,2}$/.test(t) && /[가-힣]/.test(tokens[1])); // "Fs 코레일"
    if (!junk) break;
    tokens.shift();
  }
  return tokens
    .join(' ')
    .replace(/^[^가-힣A-Za-z0-9]+/, '')
    .replace(/[^가-힣A-Za-z0-9)\]]+$/, '')
    .trim();
}

/**
 * OCR로 읽은 글자를 결제 줄 목록으로 바꾼다.
 * 화면 모양(토스): 날짜 머리글 → [사용처 ... 금액] 줄 → 그 아래 [카드·계좌] 줄, 이렇게 되풀이.
 * 머리글이 보이기 전의 줄은 "오늘"로 본다 (맨 위 "오늘" 글자는 작아서 OCR이 놓치기 쉽다).
 */
export function parseStatementText(text: string, ref: string): ScreenshotRawRow[] {
  const [, rm, rd] = ref.split('-').map(Number);
  // titleMonth: 제목에서 알아낸 월, cur: 지금 읽고 있는 날짜 머리글
  let titleMonth: number | null = null;
  let cur: { month: number; day: number } | null = null;
  const refDate = new Date(ref + 'T00:00:00');
  // 오늘(ref)에서 offset일 떨어진 날의 월·일 (오늘=0, 어제=-1)
  const dayOf = (offset: number) => {
    const d = new Date(refDate);
    d.setDate(d.getDate() + offset);
    return { month: d.getMonth() + 1, day: d.getDate() };
  };
  /** 일만 보이면: 제목의 월, 없으면 오늘 기준으로 그 일이 지난 가장 가까운 달 */
  const monthFor = (day: number) => titleMonth ?? (day <= rd ? rm : rm === 1 ? 12 : rm - 1);

  const rows: ScreenshotRawRow[] = [];
  // 바로 앞에서 읽은 결제 줄. 다음 줄이 카드·계좌 이름이면 여기에 붙인다
  let last: ScreenshotRawRow | null = null;

  // 한 줄씩 보면서 [제목 / 오늘·어제 / 날짜 머리글 / 결제 줄 / 카드 줄] 중 무엇인지 판단
  for (const line of text.split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;
    // OCR은 띄어쓰기를 들쭉날쭉 넣으므로 머리글 판단은 공백을 뺀 글자로
    const flat = raw.replace(/\s+/g, '');

    const t = TITLE_MONTH.exec(flat);
    if (t) {
      titleMonth = Number(t[1]);
      last = null;
      continue;
    }
    if (/^오늘/.test(flat)) {
      cur = dayOf(0);
      last = null;
      continue;
    }
    if (/^어제/.test(flat)) {
      cur = dayOf(-1);
      last = null;
      continue;
    }
    // '12월 27일' 머리글. 단, 끝에 금액이 붙어 있으면 결제 줄이다
    const md = HEADER_MD.exec(flat);
    if (md && !AMOUNT_END.test(raw)) {
      cur = { month: Number(md[1]), day: Number(md[2]) };
      last = null;
      continue;
    }
    // '27일 토요일'처럼 일만 있는 머리글 (OCR 오타 '2521 특요일' 같은 것도 받는다)
    const d = HEADER_D.exec(flat);
    if (d) {
      const day = Number(d[1]);
      cur = { month: monthFor(day), day };
      last = null;
      continue;
    }

    // 줄 끝에 금액이 있으면 결제 줄: 앞부분이 사용처
    const a = AMOUNT_END.exec(raw);
    if (a) {
      last = null;
      if (a[1] === '+') continue; // 입금·취소
      const amount = Number(a[2].replace(/[,.]/g, ''));
      const place = cleanPlace(raw.slice(0, a.index));
      // 금액만 있는 줄은 이번 달 합계 같은 요약 줄
      if (!place || !/[가-힣A-Za-z]/.test(place)) continue;
      const date = cur ?? dayOf(0);
      last = { ...date, place, amount, cardText: '' };
      rows.push(last);
      continue;
    }

    // 결제 줄 바로 아래 줄 = 카드·계좌
    if (last && !last.cardText) {
      last.cardText = cleanPlace(raw);
      last = null;
    }
  }
  return rows;
}

// ── 줄 목록 → 미리보기 ───────────────────────────────────────

/**
 * 예전에 같은 사용처로 입력한 카테고리 (가장 최근 것).
 * 이름이 같으면 그것, 아니면 한쪽이 다른 쪽을 포함하는 사용처 중 가장 긴 이름.
 */
export function categoryFromHistory(
  place: string,
  history: readonly { date: string; place: string; category: string }[],
  categories: readonly string[],
): string | null {
  const p = squash(place);
  if (p.length < 2) return null;
  const sorted = [...history].sort((x, y) => (x.date < y.date ? 1 : -1));
  const ok = (h: { category: string }) => categories.includes(h.category);
  const exact = sorted.find((h) => squash(h.place) === p && ok(h));
  if (exact) return exact.category;
  let best: { len: number; category: string } | null = null;
  for (const h of sorted) {
    const s = squash(h.place);
    if (s.length < 2 || !ok(h) || !(p.includes(s) || s.includes(p))) continue;
    if (!best || s.length > best.len) best = { len: s.length, category: h.category };
  }
  return best?.category ?? null;
}

const isAccount = (cardText: string) => /계좌|이체/.test(cardText.replace(/\s+/g, ''));

/** 줄 목록을 검사해서 미리보기 줄로 바꾼다. 날짜·사용처·금액이 이상한 줄은 버리고 개수를 센다 */
export function toScreenshotRows(
  raw: readonly ScreenshotRawRow[],
  labels: { cards: readonly string[]; categories: readonly string[] },
  ref: string,
  history: readonly { date: string; place: string; category: string }[] = [],
): { rows: ScreenshotRow[]; dropped: number } {
  const rows: ScreenshotRow[] = [];
  let dropped = 0;
  for (const r of raw) {
    const date = inferDate(r.month, r.day, ref);
    const place = (r.place ?? '').trim().slice(0, 100);
    const amount = Math.round(Number(r.amount));
    if (!date || !place || !(amount > 0)) {
      dropped++;
      continue;
    }
    const cardText = (r.cardText ?? '').trim();
    const account = isAccount(cardText);
    rows.push({
      date,
      place,
      amount,
      card: account
        ? null
        : ((r.card && labels.cards.includes(r.card) ? r.card : null) ?? matchLabel(cardText, labels.cards)),
      category:
        (r.category && labels.categories.includes(r.category) ? r.category : null) ??
        categoryFromHistory(place, history, labels.categories),
      content: '',
      cardText,
      account,
    });
  }
  return { rows, dropped };
}

/** 이미 입력한 내역과 같은 줄인지 (날짜·사용처·금액·카드가 같으면 같은 걸로 본다) */
export const screenshotKey = (t: { date: string; place: string; amount: number; card: string | null }) =>
  [t.date, t.place.replace(/\s+/g, ''), t.amount, t.card ?? ''].join('|');
