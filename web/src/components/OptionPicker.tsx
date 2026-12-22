import { useEffect, useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { Badge } from './Badge';

interface Option {
  readonly name: string;
  readonly color: string;
}

interface Props<T extends string> {
  id: string;
  label: string;
  options: readonly Option[];
  value: T | null;
  onChange: (name: T) => void;
  /** Enter나 클릭으로 고른 뒤 다음 칸으로 넘어갈 때 호출 */
  onDone: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

const normalize = (s: string) => s.replace(/[·\s]/g, '').toLowerCase();

/**
 * 키보드로 고르는 선택 칸.
 * - 숫자 입력 후 Enter: 그 번호의 항목
 * - 글자 입력: 이름에 포함된 항목만 걸러서 보여줌
 * - ↑/↓로 이동, Enter로 선택, Esc로 취소
 */
export function OptionPicker<T extends string>({
  id,
  label,
  options,
  value,
  onChange,
  onDone,
  inputRef,
}: Props<T>) {
  const [query, setQuery] = useState(value ?? '');
  const [highlight, setHighlight] = useState(0);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setQuery(value ?? '');
  }, [value]);

  const filtered = useMemo(() => {
    const q = query.trim();
    if (q === '' || q === value) return options;
    if (/^\d+$/.test(q)) {
      const opt = options[Number(q) - 1];
      return opt ? [opt] : [];
    }
    return options.filter((o) => normalize(o.name).includes(normalize(q)));
  }, [query, value, options]);

  useEffect(() => {
    const idx = filtered.findIndex((o) => o.name === value);
    setHighlight(idx >= 0 ? idx : 0);
  }, [filtered, value]);

  const pick = (name: string) => {
    onChange(name as T);
    setQuery(name);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      const opt = filtered[Math.min(highlight, filtered.length - 1)];
      if (opt) {
        pick(opt.name);
        onDone();
      }
    } else if (e.key === 'Escape') {
      setQuery(value ?? '');
    } else if (
      (e.key === 'Tab' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) &&
      query.trim() !== '' &&
      query !== value
    ) {
      // 입력만 하고 Enter 없이 Tab이나 Ctrl+Enter로 넘어가도 선택되게
      const opt = filtered[Math.min(highlight, filtered.length - 1)];
      if (opt) pick(opt.name);
    }
  };

  return (
    <div className="field picker">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        ref={inputRef}
        value={query}
        autoComplete="off"
        placeholder="번호 또는 이름"
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
        }}
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        onBlur={() => {
          setFocused(false);
          setQuery(value ?? '');
        }}
        onKeyDown={onKeyDown}
      />
      {/* 선택지는 이 칸에 커서가 있을 때만 보여준다 */}
      {focused && (
        <ul className="picker-options">
          {filtered.map((o, i) => (
            <li
              key={o.name}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o.name);
                onDone();
              }}
            >
              <span className="picker-num">{options.indexOf(o) + 1}</span>
              <Badge label={o.name} color={o.color} active={i === highlight} />
            </li>
          ))}
          {filtered.length === 0 && <li className="picker-empty">맞는 항목이 없어요</li>}
        </ul>
      )}
    </div>
  );
}
