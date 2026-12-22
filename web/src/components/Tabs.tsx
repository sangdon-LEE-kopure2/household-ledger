import { useEffect } from 'react';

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
    <div className="tabs" role="tablist">
      {TABS.map((t, i) => (
        <button
          key={t}
          type="button"
          role="tab"
          aria-selected={t === value}
          className={t === value ? 'tab tab-active' : 'tab'}
          onClick={() => onChange(t)}
        >
          {t} <span className="tab-count">{counts[t]}</span>
          <span className="tab-key">Alt+{i + 1}</span>
        </button>
      ))}
    </div>
  );
}
