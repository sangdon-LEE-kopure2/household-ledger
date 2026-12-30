/**
 * 일시불 목록 표. App이 이번 기간 내역만 골라서 넘겨준다.
 * 열: 선결제 체크 · 날짜(+순서 손잡이) · 사용처 · 금액 · 카드 · 카테고리 · 내용 · 수정/삭제
 * 표 모양(PC는 표, 휴대폰은 카드형)은 lib/ui.ts의 공통 클래스가 정한다.
 */
import {
  compareDateOrder,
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
import { useRowDrag } from '@/lib/useRowDrag';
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
  /** 데모 계정: 바꾸는 버튼을 모두 끈다 */
  readOnly?: boolean;
  /** 끌어서 순서를 바꾼 항목들 (order가 바뀐 것만) */
  onReorder: (changed: Transaction[]) => void;
}

export function EntryList({
  labels,
  transactions,
  onRemove,
  onEdit,
  onUpdate,
  editingId,
  onReorder,
  readOnly,
}: Props) {
  // 날짜순, 같은 날은 끌어서 정한 순서 (없으면 입력한 순서)
  const sorted = [...transactions].sort(
    compareDateOrder(
      (t) => t.date,
      (t) => t.order,
    ),
  );
  // 같은 날짜끼리만 끌어서 순서를 바꿀 수 있게 (lib/useRowDrag.tsx)
  const drag = useRowDrag(sorted, (t) => t.date, onReorder, !readOnly);

  // 훅(useRowDrag)은 항상 같은 순서로 불러야 해서, 빈 목록 처리는 훅 다음에 한다
  if (transactions.length === 0) {
    return <p className={emptyText}>이 기간에 입력한 일시불 내역이 없어요.</p>;
  }

  return (
    <div className={listCard}>
      <table className={listTable}>
        <thead>
          {/* data-row-id: 수정 뒤 이 줄로 다시 내려갈 때 찾는 표식 (App의 backToRow) */}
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
            <tr
              key={t.id}
              data-row-id={t.id}
              className={rowClass(t.id === editingId, t.prepaid)}
              // 끌기 이벤트들을 줄에 붙인다
              {...drag.rowProps(t.id)}
            >
              <td className={checkCell}>
                <PrepaidCheck
                  disabled={readOnly}
                  checked={!!t.prepaid}
                  label={`${t.place} ${formatAmount(t.amount)}원`}
                  // 체크하면 prepaid를 뒤집어 저장 → 합계에서 빠짐
                  onChange={() => onUpdate({ ...t, prepaid: !t.prepaid })}
                />
              </td>
              <td className="whitespace-nowrap">
                {drag.handle(t.id, `${t.place} ${formatAmount(t.amount)}원`)}
                {formatDateLabel(t.date)}
              </td>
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
                  disabled={readOnly}
                  className="edit-button text-muted-foreground hover:text-foreground"
                  aria-label={`${t.place} ${formatAmount(t.amount)}원 수정`}
                  // 위 입력 폼을 이 내역의 수정 모드로
                  onClick={() => onEdit(t)}
                >
                  수정
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  disabled={readOnly}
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
