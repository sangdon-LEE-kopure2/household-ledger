/** 입력 폼들이 같이 쓰는 키보드 처리와 칸 */
import { useEffect, useState, type KeyboardEvent, type RefObject } from 'react';
import { formatAmount } from '@household-ledger/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

export const isPlainEnter = (e: KeyboardEvent) =>
  e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing;

/** Enter를 누르면 다음 칸으로 이동 */
export const enterTo = (next: RefObject<HTMLInputElement | null>) => (e: KeyboardEvent<HTMLInputElement>) => {
  if (isPlainEnter(e)) {
    e.preventDefault();
    next.current?.focus();
  }
};

/**
 * 저장 요청을 다음 렌더로 미룬다.
 * (선택 칸이 Ctrl+Enter 직전에 입력 중이던 값을 먼저 확정할 수 있게)
 */
export function useDeferredSubmit(submit: () => void) {
  const [requested, setRequested] = useState(false);
  useEffect(() => {
    if (requested) {
      setRequested(false);
      submit();
    }
  });
  const request = (e: KeyboardEvent) => {
    e.preventDefault();
    setRequested(true);
  };
  return {
    /** form onKeyDown: 어디서나 Ctrl+Enter 저장 */
    onFormKeyDown: (e: KeyboardEvent<HTMLFormElement>) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) request(e);
    },
    /** 마지막 쪽 칸(내용·비고): Enter 저장 */
    enterSaves: (e: KeyboardEvent<HTMLInputElement>) => {
      if (isPlainEnter(e)) request(e);
    },
  };
}

export const parseAmount = (text: string) => Number(text.replace(/,/g, ''));

interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: 'text' | 'date';
  /** 금액: 숫자만 받고 천 단위 콤마 */
  amount?: boolean;
  /** 숫자만 (개월, 결제일) */
  numeric?: boolean;
}

export function TextField({
  id,
  label,
  value,
  onChange,
  inputRef,
  onKeyDown,
  placeholder,
  type = 'text',
  amount,
  numeric,
}: TextFieldProps) {
  return (
    <div className="field flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs font-normal text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        ref={inputRef}
        type={type}
        inputMode={amount || numeric ? 'numeric' : undefined}
        autoComplete="off"
        className={amount || numeric ? 'amount-input text-right tabular' : undefined}
        placeholder={placeholder ?? (amount ? '0' : undefined)}
        value={value}
        onChange={(e) => {
          if (amount) {
            const digits = e.target.value.replace(/\D/g, '');
            onChange(digits ? formatAmount(Number(digits)) : '');
          } else if (numeric) {
            onChange(e.target.value.replace(/\D/g, ''));
          } else {
            onChange(e.target.value);
          }
        }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}

export interface FormMessage {
  text: string;
  error: boolean;
}

export function StatusLine({ message }: { message: FormMessage | null }) {
  return (
    <p
      className={cn(
        'status mt-2 min-h-5 text-sm',
        message?.error ? 'status-error text-destructive' : 'text-success',
      )}
      aria-live="polite"
    >
      {message?.text}
    </p>
  );
}

/** 수정 중일 때 폼 위에 보이는 안내 줄 */
export function EditBanner({ label, onCancel }: { label: string; onCancel: () => void }) {
  return (
    <div
      className="edit-banner mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900"
      role="status"
    >
      <span>
        <strong>수정 중</strong> · {label}
      </span>
      <span className="text-xs text-blue-900/60">Enter/Ctrl+Enter: 수정 · Esc: 취소</span>
      <Button type="button" variant="outline" size="xs" className="ml-auto" onClick={onCancel}>
        취소
      </Button>
    </div>
  );
}
