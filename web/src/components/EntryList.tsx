import {
  labelColor,
  formatAmount,
  formatDateLabel,
  type LabelSettings,
  type Transaction,
} from '@household-ledger/shared';
import { Button } from '@/components/ui/button';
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
  labels: LabelSettings;
  transactions: Transaction[];
  onRemove: (id: string) => void;
  onEdit: (t: Transaction) => void;
  /** 선결제 체크를 바꿀 때 */
  onUpdate: (t: Transaction) => void;
  /** 수정 중인 내역 id (줄 강조) */
  editingId?: string;
}

export function EntryList({ labels, transactions, onRemove, onEdit, onUpdate, editingId }: Props) {
  if (transactions.length === 0) {
    return <p className={emptyText}>이 기간에 입력한 일시불 내역이 없어요.</p>;
  }

  // 날짜순 (같은 날은 입력한 순서대로)
  const sorted = [...transactions].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className={listCard}>
      <table className={listTable}>
        <thead>
          <tr>
            <th className={checkHead}>선결제</th>
            <th>날짜</th>
            <th>사용처</th>
            <th className={numCell}>금액</th>
            <th>카드</th>
            <th>카테고리</th>
            <th>내용</th>
            <th aria-label="수정·삭제" />
          </tr>
        </thead>
        <tbody>
          {sorted.map((t) => (
            <tr key={t.id} className={rowClass(t.id === editingId, t.prepaid)}>
              <td className={checkCell}>
                <PrepaidCheck
                  checked={!!t.prepaid}
                  label={`${t.place} ${formatAmount(t.amount)}원`}
                  onChange={() => onUpdate({ ...t, prepaid: !t.prepaid })}
                />
              </td>
              <td className="whitespace-nowrap">{formatDateLabel(t.date)}</td>
              <td>{t.place}</td>
              <td className={numCell}>{formatAmount(t.amount)}</td>
              <td>
                <Badge label={t.card} color={labelColor(labels.cards, t.card)} />
              </td>
              <td>
                <Badge label={t.category} color={labelColor(labels.categories, t.category)} />
              </td>
              <td>{t.content}</td>
              <td className={actionsCell}>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="edit-button text-muted-foreground hover:text-foreground"
                  aria-label={`${t.place} ${formatAmount(t.amount)}원 수정`}
                  onClick={() => onEdit(t)}
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="delete-button text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                  aria-label={`${t.place} ${formatAmount(t.amount)}원 삭제`}
                  onClick={() => onRemove(t.id)}
                >
                  삭제
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
