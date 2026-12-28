import { cn } from '@/lib/utils';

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
  const blackContrast = (l + 0.05) / 0.05;
  const whiteContrast = 1.05 / (l + 0.05);
  return blackContrast >= whiteContrast ? '#000' : '#fff';
}

interface Props {
  label: string;
  color: string;
  active?: boolean;
}

export function Badge({ label, color, active }: Props) {
  return (
    <span
      className={cn(
        'badge inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-black/5',
        active && 'badge-active ring-2 ring-foreground',
      )}
      style={{ backgroundColor: color, color: textColorFor(color) }}
    >
      {label}
    </span>
  );
}
