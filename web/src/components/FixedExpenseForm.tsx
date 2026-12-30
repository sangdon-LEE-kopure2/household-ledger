/**
 * 고정지출 등록 폼 (월세·통신비·구독처럼 매달 나가는 돈).
 * 한 번 등록하면 지금 보고 있는 기간(startPeriod)부터 매 기간 목록에 자동으로 나온다.
 * 결제수단 = 사용자의 카드들 + '계좌이체'. 계좌이체는 카드 합계가 아니라 계좌이체 합계로 간다.
 * 특정 달만 금액이 다르면 목록에서 그 달 금액만 바꿀 수 있다 (FixedExpenseList.tsx).
 */
import { useEffect, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  payMethodOptions,
  formatAmount,
  formatWon,
  type FixedExpense,
  type LabelOption,
  type NewFixedExpense,
  type PayMethod,
} from '@household-ledger/shared';
import {
  EditBanner,
  enterTo,
  parseAmount,
  StatusLine,
  TextField,
  useDeferredSubmit,
  useSave,
  AMOUNT_MAX,
  CONTENT_MAX,
  PLACE_MAX,
  type FormMessage,
} from './formKit';
import { DEMO_READ_ONLY } from './Feedback';
import { OptionPicker } from './OptionPicker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  /** 사용자의 카드 목록 (결제수단 = 카드 + 계좌이체) */
  cards: LabelOption[];
  /** 지금 보고 있는 기간. 이 기간부터 나온다 */
  period: string;
  /** 저장에 실패하면 오류를 던진다 */
  onAdd: (t: NewFixedExpense) => Promise<void>;
  /** 수정할 고정지출 (기본 금액·결제일 등 항목 자체를 고친다) */
  editing?: FixedExpense | null;
  onUpdate: (t: FixedExpense) => Promise<void>;
  onCancelEdit?: () => void;
  /** 데모 계정: 칸과 버튼을 끈다 */
  readOnly?: boolean;
}

/** 고정지출 등록: 한 번 등록하면 매 기간 자동으로 나온다 */
export function FixedExpenseForm({ cards, period, onAdd, editing, onUpdate, onCancelEdit, readOnly }: Props) {
  // 결제수단 선택지: 카드 목록 뒤에 계좌이체를 붙인다 (카드 목록이 바뀔 때만 다시 만든다)
  const methodOptions = useMemo(() => payMethodOptions(cards), [cards]);
  const [dayText, setDayText] = useState('');
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [content, setContent] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);
  const { save, blockWhileSaving } = useSave(setMessage);

  const dayRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const methodRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);

  // 고정지출은 결제일 칸부터 입력
  useEffect(() => {
    dayRef.current?.focus();
  }, []);

  // 수정할 항목이 들어오면 폼에 채운다
  useEffect(() => {
    if (!editing) return;
    setDayText(String(editing.day));
    setPlace(editing.place);
    setAmountText(formatAmount(editing.amount));
    setMethod(editing.method);
    setContent(editing.content);
    setMessage(null);
    dayRef.current?.focus();
  }, [editing]);

  const clear = () => {
    setDayText('');
    setPlace('');
    setAmountText('');
    setMethod(null);
    setContent('');
    dayRef.current?.focus();
  };

  const cancelEdit = () => {
    clear();
    setMessage(null);
    onCancelEdit?.();
  };

  const day = Number(dayText);
  const amount = parseAmount(amountText);

  const fail = (text: string, ref: RefObject<HTMLInputElement | null>) => {
    setMessage({ text, error: true });
    ref.current?.focus();
  };

  // 검사 → 저장. 금액 0원도 허용 (매달 바뀌는 항목은 일단 0으로 두고 달마다 넣을 수 있게)
  const submit = () => {
    if (!(day >= 1 && day <= 31)) return fail('결제일을 1~31로 입력해 주세요.', dayRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (amountText === '') return fail('금액을 입력해 주세요. (매달 바뀌면 대략 금액)', amountRef);
    if (amount > AMOUNT_MAX) return fail(`금액은 ${formatWon(AMOUNT_MAX)}까지 넣을 수 있어요.`, amountRef);
    if (!method) return fail('결제수단을 골라 주세요.', methodRef);

    const fields = { day, place: place.trim(), amount, method, content: content.trim() };
    const summary = `매월 ${day}일 ${fields.place} ${formatWon(amount)}`;
    if (editing) {
      void save(
        () => onUpdate({ ...editing, ...fields }),
        () => {
          setMessage({ text: `수정했어요: ${summary}`, error: false });
          clear();
          onCancelEdit?.();
        },
      );
      return;
    }
    void save(
      // 새로 등록하면 지금 보고 있는 기간부터 나온다
      () => onAdd({ ...fields, startPeriod: period }),
      () => {
        setMessage({ text: `등록했어요: ${summary}`, error: false });
        clear();
      },
    );
  };

  const { onFormKeyDown, enterSaves } = useDeferredSubmit(submit);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    <form
      className={cn(
        'entry-form mb-4 rounded-xl border bg-card p-4 shadow-xs sm:p-5',
        editing && 'entry-form-editing ring-2 ring-ring/40',
      )}
      onSubmit={onSubmit}
      onKeyDownCapture={blockWhileSaving}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && editing) cancelEdit();
        else onFormKeyDown(e);
      }}
    >
      {editing && (
        <EditBanner
          label={`매월 ${editing.day}일 ${editing.place} (기본 금액 ${formatWon(editing.amount)})`}
          onCancel={cancelEdit}
        />
      )}
      <fieldset disabled={readOnly} className="contents">
        <div className="entry-row entry-row-fixed grid grid-cols-2 items-end gap-3 lg:grid-cols-[110px_1.6fr_130px_1.4fr_1.8fr_auto]">
          <TextField
            id="x-day"
            label="결제일 (매월)"
            numeric
            placeholder="일"
            value={dayText}
            onChange={setDayText}
            inputRef={dayRef}
            onKeyDown={enterTo(placeRef)}
          />
          <TextField
            id="x-place"
            label="사용처"
            maxLength={PLACE_MAX}
            value={place}
            onChange={setPlace}
            inputRef={placeRef}
            onKeyDown={enterTo(amountRef)}
          />
          <TextField
            id="x-amount"
            label="금액"
            amount
            value={amountText}
            onChange={setAmountText}
            inputRef={amountRef}
            onKeyDown={enterTo(methodRef)}
          />
          <OptionPicker
            id="x-method"
            label="결제수단"
            options={methodOptions}
            value={method}
            onChange={setMethod}
            onDone={() => contentRef.current?.focus()}
            inputRef={methodRef}
          />
          <TextField
            id="x-content"
            label="내용"
            placeholder="선택"
            maxLength={CONTENT_MAX}
            value={content}
            onChange={setContent}
            inputRef={contentRef}
            onKeyDown={enterSaves}
          />
          <Button type="submit" className="save-button max-lg:col-span-2">
            {editing ? '수정' : '등록'}
          </Button>
        </div>
      </fieldset>
      {readOnly ? (
        <p className="mt-3 text-sm text-muted-foreground">{DEMO_READ_ONLY}</p>
      ) : (
        <>
          <p className="hint mt-3 text-xs text-muted-foreground max-sm:hidden">
            지금 보는 기간부터 매 기간 자동으로 나와요. 금액이 매달 다르면 아래 목록에서 그 달 금액을 눌러
            고치면 돼요.
          </p>
          <StatusLine message={message} />
        </>
      )}
    </form>
  );
}
