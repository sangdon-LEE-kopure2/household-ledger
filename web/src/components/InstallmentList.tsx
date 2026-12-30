/**
 * 할부 목록 표. 이번 기간에 결제되는 할부만 나온다 (다 갚은 할부, 아직 시작 안 한 할부는 빠짐).
 * 열: 선결제 · 구매일 · 사용처 · 이번 결제 · 회차(예: 3/6) · 결제 후 잔액 · 카드 · 카테고리 · 내용
 * 회차·잔액은 shared/domain/installments.ts가 구매일과 지금 기간으로 계산한 값(InstallmentInPeriod).
 */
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
import { useRowDrag } from '@/lib/useRowDrag';
import { Badge } from './Badge';
import { PrepaidCheck } from './PrepaidCheck';

interface Props {
  labels: LabelSettings;
  // item = 저장된 할부, round/remaining = 이번 기간 기준 계산값, prepaid = 이번 기간 선결제 여부
  rows: InstallmentInPeriod[];
  onRemove: (id: string) => void;
  onEdit: (t: Installment) => void;
  /** 선결제 체크를 바꿀 때 */
  onUpdate: (t: Installment) => void;
  /** 지금 보는 기간 (선결제는 이 기간 결제분만) */
  period: string;
  editingId?: string;
  /** 데모 계정: 바꾸는 버튼을 모두 끈다 */
  readOnly?: boolean;
  /** 끌어서 순서를 바꾼 항목들 (order가 바뀐 것만) */
  onReorder: (changed: Installment[]) => void;
}

export function InstallmentList({
  labels,
  rows,
  onRemove,
  onEdit,
  onUpdate,
  period,
  editingId,
  onReorder,
  readOnly,
}: Props) {
  // rows는 이미 구매일 → 순서로 정렬돼 있다 (shared installmentsInPeriod)
  const drag = useRowDrag(
    rows.map((r) => r.item),
    (t) => t.purchaseDate,
    onReorder,
    !readOnly,
  );
  // 빈 목록 처리는 훅 다음에 (훅은 항상 같은 순서로 불러야 함)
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
            <tr
              key={item.id}
              data-row-id={item.id}
              className={rowClass(item.id === editingId, prepaid)}
              {...drag.rowProps(item.id)}
            >
              <td className={checkCell}>
                <PrepaidCheck
                  disabled={readOnly}
                  checked={prepaid}
                  label={`${item.place} ${round}회차 ${formatAmount(item.monthlyAmount)}원`}
                  onChange={() =>
                    // 할부는 기간마다 따로 선결제 표시: 이 기간 이름을 목록에 넣거나 뺀다
                    onUpdate({ ...item, prepaidPeriods: togglePeriod(item.prepaidPeriods, period) })
                  }
                />
              </td>
              <td className="whitespace-nowrap">
                {drag.handle(item.id, `${item.place} ${formatAmount(item.monthlyAmount)}원`)}
                {formatDateLabelWithYear(item.purchaseDate)}
              </td>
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
                  disabled={readOnly}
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
                  disabled={readOnly}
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
