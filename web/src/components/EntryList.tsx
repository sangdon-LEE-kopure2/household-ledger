import {
  labelColor,
  formatAmount,
  formatDateLabel,
  type LabelSettings,
  type Transaction,
} from '@household-ledger/shared';
import { Badge } from './Badge';

interface Props {
  labels: LabelSettings;
  transactions: Transaction[];
  onRemove: (id: string) => void;
  onEdit: (t: Transaction) => void;
  /** 수정 중인 내역 id (줄 강조) */
  editingId?: string;
}

export function EntryList({ labels, transactions, onRemove, onEdit, editingId }: Props) {
  if (transactions.length === 0) {
    return <p className="empty">이 기간에 입력한 일시불 내역이 없어요.</p>;
  }

  // 날짜순 (같은 날은 입력한 순서대로)
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <table className="entry-table">
      <thead>
        <tr>
          <th>날짜</th>
          <th>사용처</th>
          <th className="num">금액</th>
          <th>카드</th>
          <th>카테고리</th>
          <th>내용</th>
          <th>비고</th>
          <th aria-label="수정·삭제" />
        </tr>
      </thead>
      <tbody>
        {sorted.map((t) => (
          <tr key={t.id} className={t.id === editingId ? 'row-editing' : undefined}>
            <td className="nowrap">{formatDateLabel(t.date)}</td>
            <td>{t.place}</td>
            <td className="num">{formatAmount(t.amount)}</td>
            <td>
              <Badge label={t.card} color={labelColor(labels.cards, t.card)} />
            </td>
            <td>
              <Badge label={t.category} color={labelColor(labels.categories, t.category)} />
            </td>
            <td>{t.content}</td>
            <td className="muted">{t.note}</td>
            <td className="row-actions">
              <button
                type="button"
                className="edit-button"
                aria-label={`${t.place} ${formatAmount(t.amount)}원 수정`}
                onClick={() => onEdit(t)}
              >
                수정
              </button>
              <button
                type="button"
                className="delete-button"
                aria-label={`${t.place} ${formatAmount(t.amount)}원 삭제`}
                onClick={() => onRemove(t.id)}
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
