import { formatWon, type MonthTotals, type NamedTotal } from '@household-ledger/shared';
import { Badge } from './Badge';

function SummaryRow({ title, rows }: { title: string; rows: NamedTotal[] }) {
  const visible = rows.filter((r) => r.total > 0).sort((a, b) => b.total - a.total);
  return (
    <div className="summary-row">
      <h3>{title}</h3>
      {visible.length === 0 ? (
        <span className="muted">-</span>
      ) : (
        <ul>
          {visible.map((r) => (
            <li key={r.name}>
              <Badge label={r.name} color={r.color} />
              <span className="summary-amount">{formatWon(r.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Figure({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={strong ? 'figure figure-strong' : 'figure'}>
      <span className="figure-label">{label}</span>
      <span className="figure-value">{formatWon(value)}</span>
    </div>
  );
}

export function Summary({ totals }: { totals: MonthTotals }) {
  return (
    <section className="summary">
      <div className="figures">
        <Figure label="일시불" value={totals.oneTime} />
        <Figure label="카드 고정지출" value={totals.fixedCard} />
        <Figure label="할부" value={totals.installment} />
        <Figure label="카드 합계" value={totals.card} />
        <Figure label="계좌이체" value={totals.transfer} />
        <Figure label="총합" value={totals.total} strong />
      </div>
      <SummaryRow title="카드별" rows={totals.byCard} />
      <SummaryRow title="카테고리별" rows={totals.byCategory} />
      <p className="summary-note muted">
        카드별은 일시불·할부·카드 고정지출, 카테고리별은 일시불·할부 기준이에요.
      </p>
    </section>
  );
}
