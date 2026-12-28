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
}

/** 금액 칸: 누르면(또는 Enter) 이 기간 금액만 고칠 수 있다 */
function AmountCell({
  row,
  period,
  onUpdate,
}: {
  row: FixedInPeriod;
  period: string;
  onUpdate: Props['onUpdate'];
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const overridden = row.item.amountByPeriod?.[period] !== undefined;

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
      className={cn(
        'amount-button cursor-pointer rounded px-1 tabular underline decoration-dotted decoration-muted-foreground/60 underline-offset-4 hover:bg-muted',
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

function Rows({ cards, rows, period, onUpdate, onRemove, onEdit, editingId }: Props) {
  const methods = payMethodOptions(cards);
  return (
    <>
      {rows.map((row) => {
        const { item } = row;
        // 이 기간에 처음 등록한 거면 완전히 삭제, 아니면 이 기간부터 해지(지난 기간 기록은 남김)
        const isNew = item.startPeriod === period;
        return (
          <tr key={item.id} className={rowClass(item.id === editingId, row.prepaid)}>
            <td className={checkCell}>
              <PrepaidCheck
                checked={row.prepaid}
                label={`${item.place} ${formatAmount(row.amount)}원`}
                onChange={() =>
                  onUpdate({ ...item, prepaidPeriods: togglePeriod(item.prepaidPeriods, period) })
                }
              />
            </td>
            <td className="whitespace-nowrap">{formatDateLabel(row.date)}</td>
            <td>{item.place}</td>
            <td className={numCell}>
              <AmountCell row={row} period={period} onUpdate={onUpdate} />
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
          <Section {...props} title="카드" rows={card} />
          <Section {...props} title="계좌이체 / 월초" rows={transfer.filter((r) => isEarlyMonth(r.date))} />
          <Section {...props} title="계좌이체 / 월말" rows={transfer.filter((r) => !isEarlyMonth(r.date))} />
        </tbody>
      </table>
    </div>
  );
}
