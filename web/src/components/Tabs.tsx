/**
 * 일시불 / 할부 / 고정지출 탭. shadcn/ui Tabs(Radix 기반)로 그리고, Alt+숫자 단축키를 더한다.
 */
import { useEffect } from 'react';
import { Tabs as TabsRoot, TabsList, TabsTrigger } from '@/components/ui/tabs';

// as const: 배열을 글자 그대로의 타입으로 고정 → Tab 타입은 '일시불' | '할부' | '고정지출'
export const TABS = ['일시불', '할부', '고정지출'] as const;
export type Tab = (typeof TABS)[number];

interface Props {
  value: Tab;
  onChange: (t: Tab) => void;
  // 탭 옆에 보일 건수 (이번 기간 기준)
  counts: Record<Tab, number>;
}

/** 입력 탭. Alt+1/2/3으로도 바꾼다. */
export function Tabs({ value, onChange, counts }: Props) {
  // 화면 어디서든 Alt+1/2/3을 누르면 탭 이동. 컴포넌트가 사라지면 이벤트 등록도 해제
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey) return;
      const i = ['1', '2', '3'].indexOf(e.key);
      if (i >= 0) {
        e.preventDefault();
        onChange(TABS[i]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onChange]);

  return (
    <TabsRoot value={value} onValueChange={(v) => onChange(v as Tab)} className="tabs mb-3">
      <TabsList className="w-full sm:w-fit sm:self-start">
        {TABS.map((t, i) => (
          // 탭 버튼: 이름 + 건수 + 단축키 안내(PC에서만)
          <TabsTrigger key={t} value={t} className="tab gap-1.5 px-4">
            {t}
            <span className="tab-count rounded-full bg-muted-foreground/10 px-1.5 text-xs tabular text-muted-foreground">
              {counts[t]}
            </span>
            <kbd className="tab-key hidden text-[11px] font-normal text-muted-foreground sm:inline">
              Alt+{i + 1}
            </kbd>
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsRoot>
  );
}
