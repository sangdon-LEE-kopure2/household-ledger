/**
 * 고정지출 목록 표. 세 묶음(섹션)으로 나눠 보여 주고, 묶음마다 소계를 단다.
 *   카드 / 계좌이체·월초(1~15일) / 계좌이체·월말(16일~)
 * 금액 칸을 누르면 "이 기간만" 금액을 바꿀 수 있다 (amountByPeriod). 기본 금액은 그대로.
 * 삭제 버튼: 이번 기간에 새로 등록한 항목이면 완전 삭제, 예전부터 있던 항목이면 "해지"
 * (이번 기간부터 안 나오게 endPeriod를 정하고, 지난 기간 기록은 남긴다).
 */
import { useState } from 'react';
import {
  labelColor,
  payMethodOptions,
  isEarlyMonth,
  shiftPeriod,
  formatAmount,
  formatDateLabel,
  formatWon,
  type FixedInPeriod,
  type FixedExpense,
  type LabelOption,
  togglePeriod,
} from '@household-ledger/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  actionsCell,
  checkCell,
  checkHead,
  emptyText,
  listCard,
  listTable,
  numCell,
  rowClass,
} from '@/lib/ui';
import { useRowDrag, type RowDrag } from '@/lib/useRowDrag';
import { Badge } from './Badge';
import { PrepaidCheck } from './PrepaidCheck';

interface Props {
  /** 사용자의 카드 목록 (배지 색) */
  cards: LabelOption[];
  period: string;
  rows: FixedInPeriod[];
  onUpdate: (item: FixedExpense) => void;
  onRemove: (id: string) => void;
  onEdit: (item: FixedExpense) => void;
  editingId?: string;
  /** 데모 계정: 바꾸는 버튼을 모두 끈다 */
  readOnly?: boolean;
  /** 끌어서 순서를 바꾼 항목들 (order가 바뀐 것만) */
  onReorder: (changed: FixedExpense[]) => void;
  /** FixedExpenseList가 만들어서 섹션들에 넘긴다 (섹션끼리 같은 끌기 상태를 써야 해서) */
  drag?: RowDrag;
}

/** 금액 칸: 누르면(또는 Enter) 이 기간 금액만 고칠 수 있다 */
// editing: 입력칸 모드인지, text: 입력 중인 금액, overridden: 이 기간 금액을 따로 정했는지(파란 글씨)
function AmountCell({
  row,
  period,
  onUpdate,
  readOnly,
}: {
  row: FixedInPeriod;
  period: string;
  onUpdate: Props['onUpdate'];
  readOnly?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const overridden = row.item.amountByPeriod?.[period] !== undefined;

  // 이 기간 이름을 키로 금액을 넣는다. 예: amountByPeriod['2026-12'] = 55000
  const save = () => {
    const value = Number(text.replace(/\D/g, '') || '0');
    onUpdate({ ...row.item, amountByPeriod: { ...row.item.amountByPeriod, [period]: value } });
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        autoFocus
        className="amount-edit h-7 w-28 rounded-md border border-ring bg-background px-2 text-right tabular outline-none ring-[3px] ring-ring/30"
        inputMode="numeric"
        value={text}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, '');
          setText(d ? formatAmount(Number(d)) : '');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) save();
          if (e.key === 'Escape') setEditing(false);
        }}
        onBlur={() => setEditing(false)}
      />
    );
  }
  return (
    <button
      type="button"
      disabled={readOnly}
      className={cn(
        'amount-button cursor-pointer rounded px-1 tabular underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 hover:bg-muted disabled:cursor-default disabled:no-underline disabled:hover:bg-transparent',
        overridden && 'amount-overridden font-semibold text-blue-700',
      )}
      title={
        overridden ? `이 기간만 고친 금액 (기본 ${formatWon(row.item.amount)})` : '눌러서 이 기간 금액 고치기'
      }
      onClick={() => {
        setText(formatAmount(row.amount));
        setEditing(true);
      }}
    >
      {formatAmount(row.amount)}
    </button>
  );
}

// 섹션 안의 줄들. 결제수단 배지 색을 위해 카드 + 계좌이체 선택지를 만든다
function Rows({ cards, rows, period, onUpdate, onRemove, onEdit, editingId, drag, readOnly }: Props) {
  const methods = payMethodOptions(cards);
  return (
    <>
      {rows.map((row) => {
        const { item } = row;
        // 이 기간에 처음 등록한 거면 완전히 삭제, 아니면 이 기간부터 해지(지난 기간 기록은 남김)
        const isNew = item.startPeriod === period;
        return (
          <tr
            key={item.id}
            data-row-id={item.id}
            className={rowClass(item.id === editingId, row.prepaid)}
            {...drag?.rowProps(item.id)}
          >
            <td className={checkCell}>
              <PrepaidCheck
                disabled={readOnly}
                checked={row.prepaid}
                label={`${item.place} ${formatAmount(row.amount)}원`}
                onChange={() =>
                  onUpdate({ ...item, prepaidPeriods: togglePeriod(item.prepaidPeriods, period) })
                }
              />
            </td>
            <td className="whitespace-nowrap">
              {drag?.handle(item.id, `${item.place} ${formatAmount(row.amount)}원`)}
              {formatDateLabel(row.date)}
            </td>
            <td>{item.place}</td>
            <td className={numCell}>
              <AmountCell row={row} period={period} onUpdate={onUpdate} readOnly={readOnly} />
            </td>
            <td>
              <Badge label={item.method} color={labelColor(methods, item.method)} />
            </td>
            <td>{item.content}</td>
            <td className={actionsCell}>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={readOnly}
                className="edit-button text-muted-foreground hover:text-foreground"
                aria-label={`${item.place} 고정지출 수정`}
                title="결제일·사용처·기본 금액·결제수단·내용 수정"
                onClick={() => onEdit(item)}
              >
                수정
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                disabled={readOnly}
                className="delete-button text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                title={isNew ? '삭제' : '이 기간부터 안 나오게 (지난 기간은 그대로)'}
                onClick={() =>
                  isNew ? onRemove(item.id) : onUpdate({ ...item, endPeriod: shiftPeriod(period, -1) })
                }
              >
                {isNew ? '삭제' : '해지'}
              </Button>
            </td>
          </tr>
        );
      })}
    </>
  );
}

// 섹션 머리줄(이름 + 소계) + 그 섹션의 줄들. 비어 있으면 섹션째 숨긴다
function Section({ title, rows, ...rest }: Props & { title: string }) {
  if (rows.length === 0) return null;
  // 선결제한 줄은 소계에서도 뺀다
  const total = rows.reduce((s, r) => s + (r.prepaid ? 0 : r.amount), 0);
  return (
    <>
      <tr className="section-row bg-muted/60 text-xs font-semibold text-muted-foreground hover:bg-muted/60!">
        <td colSpan={3}>{title}</td>
        <td className={numCell}>{formatAmount(total)}</td>
        <td colSpan={3} />
      </tr>
      <Rows rows={rows} {...rest} />
    </>
  );
}

export function FixedExpenseList(props: Props) {
  const { rows } = props;
  // 같은 날짜·같은 결제 종류(카드/계좌이체) 안에서만 옮긴다. rows는 이미 날짜 → 순서로 정렬돼 있다
  // 순서 손잡이는 같은 날짜 + 같은 종류(카드끼리, 계좌이체끼리) 안에서만 움직인다.
  // 끌기 상태(useRowDrag)는 섹션 셋이 같이 써야 하므로 여기서 한 번 만들어 drag로 넘긴다.
  const dateOf = new Map(rows.map((r) => [r.item.id, r.date]));
  const drag = useRowDrag(
    rows.map((r) => r.item),
    (t) => `${dateOf.get(t.id)}|${t.method === '계좌이체'}`,
    props.onReorder,
    !props.readOnly,
  );
  if (rows.length === 0) return <p className={emptyText}>등록된 고정지출이 없어요.</p>;

  const card = rows.filter((r) => r.item.method !== '계좌이체');
  const transfer = rows.filter((r) => r.item.method === '계좌이체');

  return (
    <div className={listCard}>
      <table className={listTable}>
        <thead>
          <tr>
            <th className={checkHead}>선결제</th>
            <th>날짜</th>
            <th>사용처</th>
            <th className={numCell}>금액</th>
            <th>결제수단</th>
            <th>내용</th>
            <th aria-label="수정·해지" />
          </tr>
        </thead>
        <tbody>
          <Section {...props} drag={drag} title="카드" rows={card} />
          <Section
            {...props}
            drag={drag}
            title="계좌이체 / 월초"
            rows={transfer.filter((r) => isEarlyMonth(r.date))}
          />
          <Section
            {...props}
            drag={drag}
            title="계좌이체 / 월말"
            rows={transfer.filter((r) => !isEarlyMonth(r.date))}
          />
        </tbody>
      </table>
    </div>
  );
}
