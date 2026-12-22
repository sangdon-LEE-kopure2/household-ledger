import { useState } from 'react';
import type { PeriodSettings } from '@household-ledger/shared';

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

  return (
    <form
      className="period-settings"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
    >
      <label>
        기본 시작일
        <input
          autoFocus
          inputMode="numeric"
          value={start}
          onChange={(e) => setStart(e.target.value.replace(/\D/g, ''))}
        />
        일
      </label>
      <label>
        카드 결제일
        <input
          inputMode="numeric"
          placeholder="선택"
          value={pay}
          onChange={(e) => setPay(e.target.value.replace(/\D/g, ''))}
        />
        일
      </label>
      <button type="submit">저장</button>
      <button type="button" onClick={onClose}>
        닫기
      </button>
      <span className="muted">
        예: 18 → 18일~다음 달 17일이 한 기간 (1이면 달력 월). 카드마다 다르면 "카드·카테고리"에서 카드별
        시작일을 넣으세요.
      </span>
      {error && <span className="status-error">{error}</span>}
    </form>
  );
}
