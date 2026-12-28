import { useEffect } from 'react';
import { Tabs as TabsRoot, TabsList, TabsTrigger } from '@/components/ui/tabs';

export const TABS = ['일시불', '할부', '고정지출'] as const;
export type Tab = (typeof TABS)[number];

interface Props {
  value: Tab;
  onChange: (t: Tab) => void;
  counts: Record<Tab, number>;
}

/** 입력 탭. Alt+1/2/3으로도 바꾼다. */
export function Tabs({ value, onChange, counts }: Props) {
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
