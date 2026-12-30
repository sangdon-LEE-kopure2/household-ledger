/**
 * 선결제 체크박스. 결제일 전에 미리 갚은 줄을 표시한다.
 * 체크 여부는 내역의 prepaid 값(할부·고정지출은 기간별 prepaidPeriods)에 저장되고,
 * 합계 계산(shared/domain/monthTotals.ts)에서 빠진다.
 */
/** 목록 줄 맨 앞의 선결제 체크박스. 체크하면 그 줄은 합계에서 빠진다. Space로도 켜고 끈다. */
export function PrepaidCheck({
  checked,
  label,
  onChange,
  disabled,
}: {
  checked: boolean;
  /** 화면 낭독기용 이름 (예: "샘플마트 53,200원") */
  label: string;
  onChange: () => void;
  /** 데모 계정 */
  disabled?: boolean;
}) {
  return (
    // 기본 체크박스라서 Tab으로 이동, Space로 켜고 끄기가 저절로 된다
    <input
      type="checkbox"
      className="prepaid-check size-4 cursor-pointer align-middle accent-primary disabled:cursor-not-allowed disabled:opacity-50"
      checked={checked}
      onChange={onChange}
      disabled={disabled}
      aria-label={`${label} 선결제`}
      title={checked ? '선결제함: 합계에서 빠져 있어요' : '선결제하면 체크 (합계에서 빠져요)'}
    />
  );
}
