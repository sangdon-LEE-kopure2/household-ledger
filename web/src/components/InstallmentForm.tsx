import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  formatAmount,
  formatWon,
  yesterday,
  type CardName,
  type CategoryName,
  type LabelOption,
  type Installment,
  type NewInstallment,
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
  /** 사용자의 카드·카테고리 목록 (순서 = 번호) */
  cards: LabelOption[];
  categories: LabelOption[];
  onAdd: (t: NewInstallment) => void;
  editing?: Installment | null;
  onUpdate?: (t: Installment) => void;
  onCancelEdit?: () => void;
}

/** 할부 입력: 월 결제액과 개월 수를 넣으면 회차·잔액은 자동 계산 */
export function InstallmentForm({ cards, categories, onAdd, editing, onUpdate, onCancelEdit }: Props) {
  const [purchaseDate, setPurchaseDate] = useState(yesterday);
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [monthsText, setMonthsText] = useState('');
  const [card, setCard] = useState<CardName | null>(null);
  const [category, setCategory] = useState<CategoryName | null>(null);
  const [content, setContent] = useState('');
  const [note, setNote] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);

  const dateRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const monthsRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    placeRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!editing) return;
    setPurchaseDate(editing.purchaseDate);
    setPlace(editing.place);
    setAmountText(formatAmount(editing.monthlyAmount));
    setMonthsText(String(editing.months));
    setCard(editing.card);
    setCategory(editing.category);
    setContent(editing.content);
    setNote(editing.note);
    setMessage(null);
    placeRef.current?.focus();
  }, [editing]);

  const clear = () => {
    setPlace('');
    setAmountText('');
    setMonthsText('');
    setCard(null);
    setCategory(null);
    setContent('');
    setNote('');
    placeRef.current?.focus();
  };

  const cancelEdit = () => {
    setPurchaseDate(yesterday());
    clear();
    setMessage(null);
    onCancelEdit?.();
  };

  const monthlyAmount = parseAmount(amountText);
  const months = Number(monthsText);

  const fail = (text: string, ref: RefObject<HTMLInputElement | null>) => {
    setMessage({ text, error: true });
    ref.current?.focus();
  };

  const submit = () => {
    if (!purchaseDate) return fail('구매일을 입력해 주세요.', dateRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (!monthlyAmount) return fail('월 결제액을 입력해 주세요.', amountRef);
    if (!(months >= 2)) return fail('개월 수를 2 이상으로 입력해 주세요.', monthsRef);
    if (!card) return fail('카드를 골라 주세요.', cardRef);
    if (!category) return fail('카테고리를 골라 주세요.', categoryRef);

    const fields = {
      purchaseDate,
      place: place.trim(),
      monthlyAmount,
      months,
      card,
      category,
      content: content.trim(),
      note: note.trim(),
    };
    const summary = `${fields.place} 월 ${formatWon(monthlyAmount)} × ${months}개월`;
    if (editing) {
      onUpdate?.({ ...editing, ...fields });
      setMessage({ text: `수정했어요: ${summary}`, error: false });
      setPurchaseDate(yesterday());
      clear();
      onCancelEdit?.();
      return;
    }
    onAdd(fields);
    setMessage({ text: `저장했어요: ${summary}`, error: false });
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
          label={`${editing.place} 월 ${formatWon(editing.monthlyAmount)} × ${editing.months}개월`}
          onCancel={cancelEdit}
        />
      )}
      <div className="entry-row entry-row-installment">
        <TextField
          id="i-date"
          label="구매일"
          type="date"
          value={purchaseDate}
          onChange={setPurchaseDate}
          inputRef={dateRef}
          onKeyDown={enterTo(placeRef)}
        />
        <TextField
          id="i-place"
          label="사용처"
          value={place}
          onChange={setPlace}
          inputRef={placeRef}
          onKeyDown={enterTo(amountRef)}
        />
        <TextField
          id="i-amount"
          label="월 결제액"
          amount
          value={amountText}
          onChange={setAmountText}
          inputRef={amountRef}
          onKeyDown={enterTo(monthsRef)}
        />
        <TextField
          id="i-months"
          label="개월"
          numeric
          placeholder="3"
          value={monthsText}
          onChange={setMonthsText}
          inputRef={monthsRef}
          onKeyDown={enterTo(cardRef)}
        />
        <OptionPicker
          id="i-card"
          label="카드"
          options={cards}
          value={card}
          onChange={setCard}
          onDone={() => categoryRef.current?.focus()}
          inputRef={cardRef}
        />
        <OptionPicker
          id="i-category"
          label="카테고리"
          options={categories}
          value={category}
          onChange={setCategory}
          onDone={() => contentRef.current?.focus()}
          inputRef={categoryRef}
        />
        <TextField
          id="i-content"
          label="내용"
          placeholder="선택"
          value={content}
          onChange={setContent}
          inputRef={contentRef}
          onKeyDown={enterSaves}
        />
        <TextField
          id="i-note"
          label="비고"
          placeholder="선택"
          value={note}
          onChange={setNote}
          inputRef={noteRef}
          onKeyDown={enterSaves}
        />
        <button type="submit" className="save-button">
          {editing ? '수정' : '저장'}
        </button>
      </div>
      <p className="hint">구매일이 속한 기간이 1회차예요. 회차와 결제 후 잔액은 자동으로 계산돼요.</p>
      <StatusLine message={message} />
    </form>
  );
}
