/**
 * 세 목록(일시불·할부·고정지출)이 같이 쓰는 Tailwind 클래스 모음.
 * 한곳에 모아 두면 세 표의 모양이 항상 같고, 고칠 때도 여기만 고치면 된다.
 * '[&_th]:...' 은 "이 요소 안의 모든 th에" 적용하는 Tailwind 문법이다.
 */
import { cn } from './utils';

/**
 * 목록 표. PC에서는 표, 휴대폰(640px 미만)에서는 줄마다 카드 모양으로 바뀐다.
 * (entry-table 등 옛 클래스 이름은 테스트가 찾는 표식이라 남겨 둔다)
 */
export const listTable = cn(
  'entry-table w-full caption-bottom text-sm',
  '[&_th]:h-9 [&_th]:px-3 [&_th:not(.num)]:text-left [&_th.num]:text-right [&_th]:text-xs [&_th]:font-medium [&_th]:text-muted-foreground [&_th]:bg-muted',
  // 목록이 길어도 머리줄은 화면 위(고정된 탭·폼 바로 아래)에 붙어 있게 (틀 고정)
  '[&_thead_th]:sticky [&_thead_th]:top-[var(--sticky-h,0px)] [&_thead_th]:z-10 [&_thead_th]:shadow-[inset_0_-1px_0_var(--border)]',
  '[&_td]:px-3 [&_td]:py-2 [&_td]:align-middle',
  '[&_tbody_tr]:border-t [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-muted/40',
  // 휴대폰: 카드 모양
  'max-sm:block max-sm:[&_thead]:hidden max-sm:[&_tbody]:block',
  'max-sm:[&_tbody_tr]:flex max-sm:[&_tbody_tr]:flex-wrap max-sm:[&_tbody_tr]:items-center',
  'max-sm:[&_tbody_tr]:gap-x-2 max-sm:[&_tbody_tr]:gap-y-1 max-sm:[&_tbody_tr]:px-3 max-sm:[&_tbody_tr]:py-2.5',
  'max-sm:[&_td]:p-0 max-sm:[&_td:empty]:hidden',
  // 1열 = 선결제 체크박스, 2열 = 날짜, 3열 = 사용처
  'max-sm:[&_td:nth-child(2)]:text-xs max-sm:[&_td:nth-child(2)]:text-muted-foreground',
  'max-sm:[&_td:nth-child(3)]:flex-1 max-sm:[&_td:nth-child(3)]:font-semibold',
  'max-sm:[&_td.num]:ml-auto max-sm:[&_td.row-actions]:basis-full',
);

// 금액 칸: 오른쪽 정렬, 숫자 폭 고정(tabular), 줄바꿈 없음
export const numCell = 'num text-right tabular whitespace-nowrap';
// 수정·삭제 버튼 칸
export const actionsCell = 'row-actions text-right whitespace-nowrap [&>button+button]:ml-1';
// 줄 모양: 수정 중인 줄은 강조색, 선결제한 줄은 흐리게
export const rowClass = (editing: boolean, prepaid = false) =>
  cn(
    editing && 'row-editing bg-highlight!',
    // 선결제한 줄: 글자는 회색(대비 기준은 지킴), 배지는 흐리게, 금액에 취소선
    prepaid &&
      'prepaid-row [&>td:not(.check-cell):not(.row-actions)]:text-muted-foreground [&_.badge]:opacity-60 [&>td.num]:line-through',
  ) || undefined;
/** 선결제 체크박스 칸 */
export const checkCell = 'check-cell w-10 text-center max-sm:w-auto';
export const checkHead = 'check-cell w-10 text-center! whitespace-nowrap';
// overflow-clip: 모서리는 둥글게 자르되, 머리줄 고정(sticky)을 막지 않는다 (overflow-hidden은 막음)
export const listCard = 'overflow-clip rounded-xl border bg-card shadow-xs';
// 목록이 비었을 때 안내 상자
export const emptyText =
  'empty rounded-xl border border-dashed bg-card/60 px-4 py-8 text-center text-sm text-muted-foreground';

/** 설정 창(기간 설정, 카드·카테고리) */
export const panel = 'mb-3 rounded-xl border border-highlight-border bg-highlight p-4 text-sm shadow-xs';
