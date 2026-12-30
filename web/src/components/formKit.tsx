/** 입력 폼들이 같이 쓰는 키보드 처리와 칸 */
import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { formatAmount } from '@household-ledger/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { saveErrorText } from '../api/client';

// 그냥 Enter인지 (Ctrl/⌘ 없이, 한글 조합 중도 아님).
// 한글 입력 중 Enter는 글자 확정용이라 다음 칸 이동으로 처리하면 마지막 글자가 사라지거나 두 번 들어간다.
export const isPlainEnter = (e: KeyboardEvent) =>
  e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing;

/** Enter를 누르면 다음 칸으로 이동 */
// 사용 예: <TextField onKeyDown={enterTo(amountRef)} /> → Enter 누르면 금액 칸으로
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
// requested를 true로 바꿔 한 번 더 그린 뒤, 그 다음 effect에서 submit을 부른다.
// (effect에 의존성 배열이 없어서 매 렌더 뒤 실행되지만, requested가 true일 때만 저장한다)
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
    /** 마지막 칸(내용 등): Enter 저장 */
    enterSaves: (e: KeyboardEvent<HTMLInputElement>) => {
      if (isPlainEnter(e)) request(e);
    },
  };
}

/**
 * 서버에 저장하는 동안의 처리. 성공하면 done(칸 비우기 등), 실패하면 오류를 보여 주고 입력한 값은 그대로 둔다.
 * 저장이 끝날 때까지 키 입력을 막는다: 다음 건을 미리 치면 저장 뒤 칸을 비울 때 같이 지워지기 때문이다.
 * (칸을 disabled로 만들면 포커스를 잃어서 키 입력만 막는다)
 */
export function useSave(setMessage: (m: FormMessage) => void) {
  const saving = useRef(false);
  return {
    save: async (run: () => Promise<void>, done: () => void) => {
      if (saving.current) return;
      saving.current = true;
      setMessage({ text: '저장하는 중…', error: false, pending: true });
      try {
        await run();
        done();
      } catch (e) {
        setMessage({ text: saveErrorText(e), error: true });
      } finally {
        saving.current = false;
      }
    },
    /** form onKeyDownCapture */
    blockWhileSaving: (e: KeyboardEvent) => {
      if (!saving.current) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}

// '53,200' → 53200
/** 서버의 한도 (api/src/common/ledger-values.ts, 각 DTO) */
export const PLACE_MAX = 100;
export const CONTENT_MAX = 200;
export const AMOUNT_MAX = 2_000_000_000;
export const MONTHS_MAX = 60;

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
  /** 글자 수 한도 (서버와 같은 값) */
  maxLength?: number;
}

// 라벨 + 입력칸 한 묶음. 금액 칸은 입력하는 대로 콤마를 붙여 보여 준다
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
  maxLength,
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
        maxLength={maxLength}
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
  /** 저장하는 중 */
  pending?: boolean;
}

// 저장 결과 안내 줄 (초록: 성공, 빨강: 오류). aria-live: 화면 낭독기가 바뀐 문구를 읽어 준다
export function StatusLine({ message }: { message: FormMessage | null }) {
  return (
    <p
      className={cn(
        'status mt-2 min-h-5 text-sm',
        message?.error
          ? 'status-error text-destructive'
          : message?.pending
            ? 'text-muted-foreground'
            : 'text-success',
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
