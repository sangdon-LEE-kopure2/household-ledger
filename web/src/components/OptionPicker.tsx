/**
 * 카드·카테고리·내용(고정지출 결제수단 등)을 키보드로 빠르게 고르는 칸.
 * 목록 순서 번호(1, 2, 3…)가 붙어 있어서 "2 Enter"처럼 숫자만으로도 고를 수 있다.
 * <T extends string>: 고르는 값의 타입을 부르는 쪽에서 정한다 (예: 결제수단 이름).
 */
import { useEffect, useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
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

// 비교용: 가운뎃점·공백 빼고 소문자로 ('집·용품' ≒ '집용품')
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
  // query: 칸에 보이는 글자, highlight: ↑↓로 가리키는 항목 번호, focused: 목록을 펼칠지
  const [query, setQuery] = useState(value ?? '');
  const [highlight, setHighlight] = useState(0);
  const [focused, setFocused] = useState(false);

  // 바깥에서 값이 바뀌면(수정 모드 진입, 저장 후 초기화) 칸 글자도 맞춘다
  useEffect(() => {
    setQuery(value ?? '');
  }, [value]);

  // 입력한 글자에 맞는 선택지. 숫자만 넣으면 그 번호 하나, 글자면 이름에 포함된 것들
  const filtered = useMemo(() => {
    const q = query.trim();
    if (q === '' || q === value) return options;
    if (/^\d+$/.test(q)) {
      const opt = options[Number(q) - 1];
      return opt ? [opt] : [];
    }
    return options.filter((o) => normalize(o.name).includes(normalize(q)));
  }, [query, value, options]);

  // 선택지가 바뀌면 지금 고른 항목(없으면 첫 항목)을 가리킨다
  useEffect(() => {
    const idx = filtered.findIndex((o) => o.name === value);
    setHighlight(idx >= 0 ? idx : 0);
  }, [filtered, value]);

  // 항목 고르기: 부모에 알리고 칸에도 이름을 채운다
  const pick = (name: string) => {
    onChange(name as T);
    setQuery(name);
  };

  // 키보드 처리: ↑↓ 이동 / Enter 고르고 다음 칸 / Esc 원래대로 / Tab·Ctrl+Enter 입력 중이던 것 확정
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
    <div className="field picker relative flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        ref={inputRef}
        value={query}
        autoComplete="off"
        placeholder="번호 또는 이름"
        onChange={(e) => {
          setQuery(e.target.value);
          setHighlight(0);
        }}
        // 칸에 들어오면 글자를 전부 선택 → 바로 새로 입력하면 덮어쓴다
        onFocus={(e) => {
          setFocused(true);
          e.target.select();
        }}
        // 칸을 떠나면 목록을 닫고, 고르지 않은 입력은 원래 값으로 되돌린다
        onBlur={() => {
          setFocused(false);
          setQuery(value ?? '');
        }}
        onKeyDown={onKeyDown}
      />
      {/* 선택지는 이 칸에 커서가 있을 때만 보여준다 */}
      {focused && (
        <ul className="picker-options absolute top-full left-0 z-20 mt-1 max-h-72 w-full min-w-48 overflow-auto rounded-lg border bg-popover p-1 shadow-lg">
          {filtered.map((o, i) => (
            <li
              key={o.name}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5',
                i === highlight ? 'bg-accent' : 'hover:bg-accent/60',
              )}
              // click 대신 mousedown: 칸의 blur(목록 닫힘)보다 먼저 실행되게. preventDefault로 포커스도 유지
              onMouseDown={(e) => {
                e.preventDefault();
                pick(o.name);
                onDone();
              }}
            >
              <span className="picker-num w-5 text-right text-xs text-muted-foreground tabular">
                {options.indexOf(o) + 1}
              </span>
              <Badge label={o.name} color={o.color} active={i === highlight} />
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="picker-empty px-2 py-1.5 text-sm text-muted-foreground">맞는 항목이 없어요</li>
          )}
        </ul>
      )}
    </div>
  );
}
