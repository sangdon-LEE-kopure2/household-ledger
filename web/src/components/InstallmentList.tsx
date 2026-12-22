import {
  labelColor,
  formatAmount,
  formatDateLabelWithYear,
  type Installment,
  type LabelSettings,
  type InstallmentInPeriod,
} from '@household-ledger/shared';
import { Badge } from './Badge';

interface Props {
  labels: LabelSettings;
  rows: InstallmentInPeriod[];
  onRemove: (id: string) => void;
  onEdit: (t: Installment) => void;
  editingId?: string;
}

export function InstallmentList({ labels, rows, onRemove, onEdit, editingId }: Props) {
  if (rows.length === 0) return <p className="empty">이 기간에 결제되는 할부가 없어요.</p>;

  return (
    <table className="entry-table">
      <thead>
        <tr>
          <th>구매일</th>
          <th>사용처</th>
          <th className="num">이번 결제</th>
          <th className="num">회차</th>
          <th className="num">결제 후 잔액</th>
          <th>카드</th>
          <th>카테고리</th>
          <th>내용</th>
          <th>비고</th>
          <th aria-label="수정·삭제" />
        </tr>
      </thead>
      <tbody>
        {rows.map(({ item, round, remaining }) => (
          <tr key={item.id} className={item.id === editingId ? 'row-editing' : undefined}>
            <td className="nowrap">{formatDateLabelWithYear(item.purchaseDate)}</td>
            <td>{item.place}</td>
            <td className="num">{formatAmount(item.monthlyAmount)}</td>
            <td className="num nowrap">
              {round}/{item.months}
            </td>
            <td className="num">{formatAmount(remaining)}</td>
            <td>
              <Badge label={item.card} color={labelColor(labels.cards, item.card)} />
            </td>
            <td>
              <Badge label={item.category} color={labelColor(labels.categories, item.category)} />
            </td>
            <td>{item.content}</td>
            <td className="muted">{item.note}</td>
            <td className="row-actions">
              <button
                type="button"
                className="edit-button"
                aria-label={`${item.place} 할부 수정`}
                onClick={() => onEdit(item)}
              >
                수정
              </button>
              <button
                type="button"
                className="delete-button"
                aria-label={`${item.place} 할부 삭제 (모든 회차)`}
                title="모든 회차에서 삭제"
                onClick={() => onRemove(item.id)}
              >
                삭제
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
