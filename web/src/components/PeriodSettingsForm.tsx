import { useState } from 'react';
import type { PeriodSettings } from '@household-ledger/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { panel } from '@/lib/ui';
import { cn } from '@/lib/utils';

interface Props {
  value: PeriodSettings;
  onSave: (v: PeriodSettings) => void;
  onClose: () => void;
}

/** 사용자별 기간 설정: 시작일(예: 18일 → 18일~다음 달 17일), 결제일(표시용) */
export function PeriodSettingsForm({ value, onSave, onClose }: Props) {
  const [start, setStart] = useState(String(value.startDay));
  const [pay, setPay] = useState(value.payDay ? String(value.payDay) : '');
  const [error, setError] = useState('');

  const save = () => {
    const startDay = Number(start);
    const payDay = pay ? Number(pay) : undefined;
    if (!(startDay >= 1 && startDay <= 28)) return setError('시작일은 1~28로 넣어 주세요.');
    if (payDay !== undefined && !(payDay >= 1 && payDay <= 28))
      return setError('결제일은 1~28로 넣어 주세요.');
    onSave({ startDay, payDay });
    onClose();
  };

  const dayInput = 'h-8 w-14 text-right';
  return (
    <form
      className={cn(panel, 'period-settings flex flex-wrap items-center gap-3')}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <label className="flex items-center gap-1.5">
        기본 시작일
        <Input
          autoFocus
          className={dayInput}
          inputMode="numeric"
          value={start}
          onChange={(e) => setStart(e.target.value.replace(/\D/g, ''))}
        />
        일
      </label>
      <label className="flex items-center gap-1.5">
        카드 결제일
        <Input
          className={dayInput}
          inputMode="numeric"
          placeholder="선택"
          value={pay}
          onChange={(e) => setPay(e.target.value.replace(/\D/g, ''))}
        />
        일
      </label>
      <Button type="submit" size="sm">
        저장
      </Button>
      <Button type="button" variant="outline" size="sm" onClick={onClose}>
        닫기
      </Button>
      <span className="basis-full text-xs text-muted-foreground">
        예: 18 → 18일~다음 달 17일이 한 기간 (1이면 달력 월). 카드마다 다르면 "카드·카테고리"에서 카드별
        시작일을 넣으세요.
      </span>
      {error && <span className="status-error text-destructive">{error}</span>}
    </form>
  );
}
