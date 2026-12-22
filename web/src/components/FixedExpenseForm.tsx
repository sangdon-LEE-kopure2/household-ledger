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
  type FormMessage,
} from './formKit';
import { OptionPicker } from './OptionPicker';

interface Props {
  /** 사용자의 카드 목록 (결제수단 = 카드 + 계좌이체) */
  cards: LabelOption[];
  /** 지금 보고 있는 기간. 이 기간부터 나온다 */
  period: string;
  onAdd: (t: NewFixedExpense) => void;
  /** 수정할 고정지출 (기본 금액·결제일 등 항목 자체를 고친다) */
  editing?: FixedExpense | null;
  onUpdate?: (t: FixedExpense) => void;
  onCancelEdit?: () => void;
}

/** 고정지출 등록: 한 번 등록하면 매 기간 자동으로 나온다 */
export function FixedExpenseForm({ cards, period, onAdd, editing, onUpdate, onCancelEdit }: Props) {
  const methodOptions = useMemo(() => payMethodOptions(cards), [cards]);
  const [dayText, setDayText] = useState('');
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [method, setMethod] = useState<PayMethod | null>(null);
  const [content, setContent] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);

  const dayRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const methodRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dayRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!editing) return;
    setDayText(String(editing.day));
    setPlace(editing.place);
    setAmountText(formatAmount(editing.amount));
    setMethod(editing.method);
    setContent(editing.content);
    setNote(editing.note);
    setMessage(null);
    dayRef.current?.focus();
  }, [editing]);

  const clear = () => {
    setDayText('');
    setPlace('');
    setAmountText('');
    setMethod(null);
    setContent('');
    setNote('');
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

  const submit = () => {
    if (!(day >= 1 && day <= 31)) return fail('결제일을 1~31로 입력해 주세요.', dayRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (amountText === '') return fail('금액을 입력해 주세요. (매달 바뀌면 대략 금액)', amountRef);
    if (!method) return fail('결제수단을 골라 주세요.', methodRef);

    const fields = { day, place: place.trim(), amount, method, content: content.trim(), note: note.trim() };
    const summary = `매월 ${day}일 ${fields.place} ${formatWon(amount)}`;
    if (editing) {
      onUpdate?.({ ...editing, ...fields });
      setMessage({ text: `수정했어요: ${summary}`, error: false });
      clear();
      onCancelEdit?.();
      return;
    }
    onAdd({ ...fields, startPeriod: period });
    setMessage({ text: `등록했어요: ${summary}`, error: false });
    clear();
  };

  const { onFormKeyDown, enterSaves } = useDeferredSubmit(submit);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    <form
      className={editing ? 'entry-form entry-form-editing' : 'entry-form'}
      onSubmit={onSubmit}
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
      <div className="entry-row entry-row-fixed">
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
          value={content}
          onChange={setContent}
          inputRef={contentRef}
          onKeyDown={enterSaves}
        />
        <TextField
          id="x-note"
          label="비고"
          placeholder="선택"
          value={note}
          onChange={setNote}
          inputRef={noteRef}
          onKeyDown={enterSaves}
        />
        <button type="submit" className="save-button">
          {editing ? '수정' : '등록'}
        </button>
      </div>
      <p className="hint">
        지금 보는 기간부터 매 기간 자동으로 나와요. 금액이 매달 다르면 아래 목록에서 그 달 금액을 눌러 고치면
        돼요.
      </p>
      <StatusLine message={message} />
    </form>
  );
}
