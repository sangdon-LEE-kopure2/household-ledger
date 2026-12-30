/**
 * 카드·카테고리 이름을 색 배지로 보여 주는 컴포넌트.
 * 색은 사용자가 고르므로, 글자색(검정/흰색)은 배경 밝기를 계산해 읽기 쉬운 쪽으로 자동 선택한다.
 */
import { cn } from '@/lib/utils';

// '#RRGGBB' 색의 상대 밝기(0=검정 ~ 1=흰색). 웹 접근성 기준(WCAG)의 계산식.
// R·G·B를 각각 0~1로 바꾸고, 사람 눈에 맞게 보정한 뒤 초록에 가장 큰 가중치를 준다.
function luminance(hex: string): number {
  const v = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

/** 배경색과 대비가 더 큰 글자색(검정/흰색)을 고른다. */
function textColorFor(bg: string): string {
  const l = luminance(bg);
  // 대비 비율 = (밝은 쪽 + 0.05) / (어두운 쪽 + 0.05). 흰색 밝기는 1, 검정은 0
  const blackContrast = (l + 0.05) / 0.05;
  const whiteContrast = 1.05 / (l + 0.05);
  return blackContrast >= whiteContrast ? '#000' : '#fff';
}

interface Props {
  label: string;
  color: string;
  // 입력 폼에서 지금 고른 항목이면 테두리 강조
  active?: boolean;
}

export function Badge({ label, color, active }: Props) {
  return (
    <span
      className={cn(
        'badge inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-black/5',
        active && 'badge-active ring-2 ring-foreground',
      )}
      // 배경색은 사용자 데이터라 Tailwind 클래스로 못 정하고 style로 넣는다
      style={{ backgroundColor: color, color: textColorFor(color) }}
    >
      {label}
    </span>
  );
}
