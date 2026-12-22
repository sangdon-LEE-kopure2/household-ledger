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
} from '@household-ledger/shared';
import { Badge } from './Badge';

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
        className="amount-edit"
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
      className={overridden ? 'amount-button amount-overridden' : 'amount-button'}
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
          <tr key={item.id} className={item.id === editingId ? 'row-editing' : undefined}>
            <td className="nowrap">{formatDateLabel(row.date)}</td>
            <td>{item.place}</td>
            <td className="num">
              <AmountCell row={row} period={period} onUpdate={onUpdate} />
            </td>
            <td>
              <Badge label={item.method} color={labelColor(methods, item.method)} />
            </td>
            <td>{item.content}</td>
            <td className="muted">{item.note}</td>
            <td className="row-actions">
              <button
                type="button"
                className="edit-button"
                aria-label={`${item.place} 고정지출 수정`}
                title="결제일·사용처·기본 금액·결제수단·내용·비고 수정"
                onClick={() => onEdit(item)}
              >
                수정
              </button>
              <button
                type="button"
                className="delete-button"
                title={isNew ? '삭제' : '이 기간부터 안 나오게 (지난 기간은 그대로)'}
                onClick={() =>
                  isNew ? onRemove(item.id) : onUpdate({ ...item, endPeriod: shiftPeriod(period, -1) })
                }
              >
                {isNew ? '삭제' : '해지'}
              </button>
            </td>
          </tr>
        );
      })}
    </>
  );
}

function Section({ title, rows, ...rest }: Props & { title: string }) {
  if (rows.length === 0) return null;
  const total = rows.reduce((s, r) => s + r.amount, 0);
  return (
    <>
      <tr className="section-row">
        <td colSpan={2}>{title}</td>
        <td className="num">{formatAmount(total)}</td>
        <td colSpan={4} />
      </tr>
      <Rows rows={rows} {...rest} />
    </>
  );
}

export function FixedExpenseList(props: Props) {
  const { rows } = props;
  if (rows.length === 0) return <p className="empty">등록된 고정지출이 없어요.</p>;

  const card = rows.filter((r) => r.item.method !== '계좌이체');
  const transfer = rows.filter((r) => r.item.method === '계좌이체');

  return (
    <table className="entry-table">
      <thead>
        <tr>
          <th>날짜</th>
          <th>사용처</th>
          <th className="num">금액</th>
          <th>결제수단</th>
          <th>내용</th>
          <th>비고</th>
          <th aria-label="수정·해지" />
        </tr>
      </thead>
      <tbody>
        <Section {...props} title="카드" rows={card} />
        <Section {...props} title="계좌이체 / 월초" rows={transfer.filter((r) => isEarlyMonth(r.date))} />
        <Section {...props} title="계좌이체 / 월말" rows={transfer.filter((r) => !isEarlyMonth(r.date))} />
      </tbody>
    </table>
  );
}
