import { useEffect, useRef, useState, type FormEvent, type RefObject } from 'react';
import {
  formatAmount,
  formatWon,
  yesterday,
  type CardName,
  type CategoryName,
  type LabelOption,
  type NewTransaction,
  type Transaction,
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
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  /** 사용자의 카드·카테고리 목록 (순서 = 번호) */
  cards: LabelOption[];
  categories: LabelOption[];
  onAdd: (t: NewTransaction) => void;
  /** 수정할 내역 (목록에서 "수정"을 누르면 들어옴) */
  editing?: Transaction | null;
  onUpdate?: (t: Transaction) => void;
  onCancelEdit?: () => void;
}

/** 일시불 입력·수정 */
export function EntryForm({ cards, categories, onAdd, editing, onUpdate, onCancelEdit }: Props) {
  const [date, setDate] = useState(yesterday);
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [card, setCard] = useState<CardName | null>(null);
  const [category, setCategory] = useState<CategoryName | null>(null);
  const [content, setContent] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);

  const dateRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    placeRef.current?.focus();
  }, []);

  // 수정할 내역이 들어오면 폼에 채운다
  useEffect(() => {
    if (!editing) return;
    setDate(editing.date);
    setPlace(editing.place);
    setAmountText(formatAmount(editing.amount));
    setCard(editing.card);
    setCategory(editing.category);
    setContent(editing.content);
    setMessage(null);
    placeRef.current?.focus();
  }, [editing]);

  const amount = parseAmount(amountText);

  /** 날짜만 남기고 비운다 */
  const clear = () => {
    setPlace('');
    setAmountText('');
    setCard(null);
    setCategory(null);
    setContent('');
    placeRef.current?.focus();
  };

  const cancelEdit = () => {
    setDate(yesterday());
    clear();
    setMessage(null);
    onCancelEdit?.();
  };

  const fail = (text: string, ref: RefObject<HTMLInputElement | null>) => {
    setMessage({ text, error: true });
    ref.current?.focus();
  };

  const submit = () => {
    if (!date) return fail('날짜를 입력해 주세요.', dateRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (!amount) return fail('금액을 입력해 주세요.', amountRef);
    if (!card) return fail('카드를 골라 주세요.', cardRef);
    if (!category) return fail('카테고리를 골라 주세요.', categoryRef);

    const fields = {
      date,
      place: place.trim(),
      amount,
      card,
      category,
      content: content.trim(),
    };
    if (editing) {
      onUpdate?.({ ...editing, ...fields });
      setMessage({ text: `수정했어요: ${fields.place} ${formatWon(amount)}`, error: false });
      setDate(yesterday());
      clear();
      onCancelEdit?.();
      return;
    }
    onAdd(fields);
    setMessage({ text: `저장했어요: ${fields.place} ${formatWon(amount)}`, error: false });
    // 날짜만 남기고 초기화 → 사용처부터 다음 건 입력
    clear();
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
      onKeyDown={(e) => {
        if (e.key === 'Escape' && editing) cancelEdit();
        else onFormKeyDown(e);
      }}
    >
      {editing && (
        <EditBanner label={`${editing.place} ${formatWon(editing.amount)}`} onCancel={cancelEdit} />
      )}
      <div className="entry-row entry-row-onetime grid grid-cols-2 items-end gap-3 lg:grid-cols-[150px_1.4fr_120px_1.3fr_1.5fr_1.6fr_auto]">
        <TextField
          id="f-date"
          label="날짜"
          type="date"
          value={date}
          onChange={setDate}
          inputRef={dateRef}
          onKeyDown={enterTo(placeRef)}
        />
        <TextField
          id="f-place"
          label="사용처"
          value={place}
          onChange={setPlace}
          inputRef={placeRef}
          onKeyDown={enterTo(amountRef)}
        />
        <TextField
          id="f-amount"
          label="금액"
          amount
          value={amountText}
          onChange={setAmountText}
          inputRef={amountRef}
          onKeyDown={enterTo(cardRef)}
        />
        <OptionPicker
          id="f-card"
          label="카드"
          options={cards}
          value={card}
          onChange={setCard}
          onDone={() => categoryRef.current?.focus()}
          inputRef={cardRef}
        />
        <OptionPicker
          id="f-category"
          label="카테고리"
          options={categories}
          value={category}
          onChange={setCategory}
          onDone={() => contentRef.current?.focus()}
          inputRef={categoryRef}
        />
        <TextField
          id="f-content"
          label="내용"
          placeholder="선택"
          value={content}
          onChange={setContent}
          inputRef={contentRef}
          onKeyDown={enterSaves}
        />
        <Button type="submit" className="save-button max-lg:col-span-2">
          {editing ? '수정' : '저장'}
        </Button>
      </div>
      <p className="hint mt-3 text-xs text-muted-foreground max-sm:hidden">
        Enter: 다음 칸 · 카드/카테고리는 번호나 이름 일부 입력 후 Enter · 내용에서 Enter: 저장 · 어디서나
        Ctrl+Enter: 저장
      </p>
      <StatusLine message={message} />
    </form>
  );
}
