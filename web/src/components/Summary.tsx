/**
 * 요약 카드: 이번 기간 합계(일시불·카드 고정지출·할부·카드 합계·계좌이체·총합)와
 * 카드별·카테고리별 금액 배지. 계산은 shared/domain/monthTotals.ts가 하고 여기는 보여 주기만 한다.
 */
import { formatWon, type MonthTotals, type NamedTotal } from '@household-ledger/shared';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { Badge } from './Badge';

// 카드별 / 카테고리별 한 줄. 0원인 항목은 숨기고 큰 금액부터
function SummaryRow({ title, rows }: { title: string; rows: NamedTotal[] }) {
  const visible = rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  return (
    <div className="summary-row flex items-start gap-3 max-sm:flex-col max-sm:gap-1.5">
      <h3 className="w-20 shrink-0 pt-0.5 text-xs font-medium text-muted-foreground">{title}</h3>
      {visible.length === 0 ? (
        <span className="text-muted-foreground">-</span>
      ) : (
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
          {visible.map((r) => (
            <li key={r.name} className="flex items-center gap-1.5">
              <Badge label={r.name} color={r.color} />
              <span className="tabular text-sm">{formatWon(r.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 숫자 하나 (라벨 + 금액). strong이면 크게 (총합)
function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className={cn('tabular font-semibold', strong ? 'text-xl sm:text-2xl' : 'text-base sm:text-lg')}>
        {formatWon(value)}
      </span>
    </div>
  );
}

// PC는 6칸 한 줄, 휴대폰은 3칸씩 두 줄
export function Summary({ totals }: { totals: MonthTotals }) {
  return (
    <Card className="summary mb-4 gap-0 py-0">
      <CardContent className="flex flex-col gap-3 p-4 sm:p-5">
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
          <Figure label="일시불" value={totals.oneTime} />
          <Figure label="카드 고정지출" value={totals.fixedCard} />
          <Figure label="할부" value={totals.installment} />
          <Figure label="카드 합계" value={totals.card} />
          <Figure label="계좌이체" value={totals.transfer} />
          <div className="flex flex-col gap-0.5">
            <Figure label={totals.prepaid > 0 ? '총합 (남은 금액)' : '총합'} value={totals.total} strong />
            {totals.prepaid > 0 && (
              <span className="summary-prepaid text-xs whitespace-nowrap text-muted-foreground tabular">
                선결제 {formatWon(totals.prepaid)} 제외
              </span>
            )}
          </div>
        </div>
        <Separator />
        <SummaryRow title="카드별" rows={totals.byCard} />
        <SummaryRow title="카테고리별" rows={totals.byCategory} />
        <p className="text-xs text-muted-foreground">
          카드별은 일시불·할부·카드 고정지출, 카테고리별은 일시불·할부 기준이에요. 선결제로 체크한 줄은 모든
          합계에서 빠져요.
        </p>
      </CardContent>
    </Card>
  );
}
