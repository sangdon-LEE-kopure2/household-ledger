/** 목록 줄 맨 앞의 선결제 체크박스. 체크하면 그 줄은 합계에서 빠진다. Space로도 켜고 끈다. */
export function PrepaidCheck({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  /** 화면 낭독기용 이름 (예: "샘플마트 53,200원") */
  label: string;
  onChange: () => void;
}) {
  return (
    <input
      type="checkbox"
      className="prepaid-check size-4 cursor-pointer align-middle accent-primary"
      checked={checked}
      onChange={onChange}
      aria-label={`${label} 선결제`}
      title={checked ? '선결제함: 합계에서 빠져 있어요' : '선결제하면 체크 (합계에서 빠져요)'}
    />
  );
}
