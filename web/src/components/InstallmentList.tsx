import {
  labelColor,
  formatAmount,
  formatDateLabelWithYear,
  type Installment,
  type LabelSettings,
  type InstallmentInPeriod,
  togglePeriod,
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
  rows: InstallmentInPeriod[];
  onRemove: (id: string) => void;
  onEdit: (t: Installment) => void;
  /** 선결제 체크를 바꿀 때 */
  onUpdate: (t: Installment) => void;
  /** 지금 보는 기간 (선결제는 이 기간 결제분만) */
  period: string;
  editingId?: string;
}

export function InstallmentList({ labels, rows, onRemove, onEdit, onUpdate, period, editingId }: Props) {
  if (rows.length === 0) return <p className={emptyText}>이 기간에 결제되는 할부가 없어요.</p>;

  return (
    <div className={listCard}>
      <table className={listTable}>
        <thead>
          <tr>
            <th className={checkHead}>선결제</th>
            <th>구매일</th>
            <th>사용처</th>
            <th className={numCell}>이번 결제</th>
            <th className={numCell}>회차</th>
            <th className={numCell}>결제 후 잔액</th>
            <th>카드</th>
            <th>카테고리</th>
            <th>내용</th>
            <th aria-label="수정·삭제" />
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, round, remaining, prepaid }) => (
            <tr key={item.id} className={rowClass(item.id === editingId, prepaid)}>
              <td className={checkCell}>
                <PrepaidCheck
                  checked={prepaid}
                  label={`${item.place} ${round}회차 ${formatAmount(item.monthlyAmount)}원`}
                  onChange={() =>
                    onUpdate({ ...item, prepaidPeriods: togglePeriod(item.prepaidPeriods, period) })
                  }
                />
              </td>
              <td className="whitespace-nowrap">{formatDateLabelWithYear(item.purchaseDate)}</td>
              <td>{item.place}</td>
              <td className={numCell}>{formatAmount(item.monthlyAmount)}</td>
              <td className="num nowrap">
                {round}/{item.months}
              </td>
              <td className={numCell}>{formatAmount(remaining)}</td>
              <td>
                <Badge label={item.card} color={labelColor(labels.cards, item.card)} />
              </td>
              <td>
                <Badge label={item.category} color={labelColor(labels.categories, item.category)} />
              </td>
              <td>{item.content}</td>
              <td className={actionsCell}>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="edit-button text-muted-foreground hover:text-foreground"
                  aria-label={`${item.place} 할부 수정`}
                  onClick={() => onEdit(item)}
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className="delete-button text-muted-foreground hover:border-destructive/40 hover:bg-destructive/5 hover:text-destructive"
                  aria-label={`${item.place} 할부 삭제 (모든 회차)`}
                  title="모든 회차에서 삭제"
                  onClick={() => onRemove(item.id)}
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
