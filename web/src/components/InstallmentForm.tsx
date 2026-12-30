/**
 * 할부 입력 폼. 구조와 키보드 흐름은 일시불 폼(EntryForm.tsx)과 같고 칸만 다르다.
 * 칸: 구매일 · 사용처 · 월 결제액 · 개월 · 카드 · 카테고리 · 내용
 * 몇 회차인지, 남은 금액은 저장하지 않고 화면에서 그때그때 계산한다 (shared/domain/installments.ts).
 * 그래서 달이 지나도 데이터를 고칠 필요가 없다.
 */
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
  useSave,
  AMOUNT_MAX,
  CONTENT_MAX,
  MONTHS_MAX,
  PLACE_MAX,
  type FormMessage,
} from './formKit';
import { DEMO_READ_ONLY } from './Feedback';
import { OptionPicker } from './OptionPicker';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  /** 사용자의 카드·카테고리 목록 (순서 = 번호) */
  cards: LabelOption[];
  categories: LabelOption[];
  /** 저장에 실패하면 오류를 던진다 */
  onAdd: (t: NewInstallment) => Promise<void>;
  editing?: Installment | null;
  onUpdate: (t: Installment) => Promise<void>;
  onCancelEdit?: () => void;
  /** 데모 계정: 칸과 버튼을 끈다 */
  readOnly?: boolean;
}

/** 할부 입력: 월 결제액과 개월 수를 넣으면 회차·잔액은 자동 계산 */
export function InstallmentForm({
  cards,
  categories,
  onAdd,
  editing,
  onUpdate,
  onCancelEdit,
  readOnly,
}: Props) {
  // 칸마다 상태 하나씩 (금액·개월은 글자로 들고 있다가 저장할 때 숫자로)
  const [purchaseDate, setPurchaseDate] = useState(yesterday);
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [monthsText, setMonthsText] = useState('');
  const [card, setCard] = useState<CardName | null>(null);
  const [category, setCategory] = useState<CategoryName | null>(null);
  const [content, setContent] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);
  const { save, blockWhileSaving } = useSave(setMessage);

  const dateRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const monthsRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);

  // 처음 나타나면 사용처 칸에 커서
  useEffect(() => {
    placeRef.current?.focus();
  }, []);

  // 수정할 할부가 들어오면 폼에 채운다
  useEffect(() => {
    if (!editing) return;
    setPurchaseDate(editing.purchaseDate);
    setPlace(editing.place);
    setAmountText(formatAmount(editing.monthlyAmount));
    setMonthsText(String(editing.months));
    setCard(editing.card);
    setCategory(editing.category);
    setContent(editing.content);
    setMessage(null);
    placeRef.current?.focus();
  }, [editing]);

  // 구매일만 남기고 비운다
  const clear = () => {
    setPlace('');
    setAmountText('');
    setMonthsText('');
    setCard(null);
    setCategory(null);
    setContent('');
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

  // 검사 → 수정이면 onUpdate, 아니면 onAdd. 할부는 2~60개월
  const submit = () => {
    if (!purchaseDate) return fail('구매일을 입력해 주세요.', dateRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (!monthlyAmount) return fail('월 결제액을 입력해 주세요.', amountRef);
    if (monthlyAmount > AMOUNT_MAX)
      return fail(`금액은 ${formatWon(AMOUNT_MAX)}까지 넣을 수 있어요.`, amountRef);
    if (!(months >= 2 && months <= MONTHS_MAX))
      return fail(`개월 수를 2~${MONTHS_MAX}로 입력해 주세요.`, monthsRef);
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
    };
    const summary = `${fields.place} 월 ${formatWon(monthlyAmount)} × ${months}개월`;
    if (editing) {
      void save(
        () => onUpdate({ ...editing, ...fields }),
        () => {
          setMessage({ text: `수정했어요: ${summary}`, error: false });
          setPurchaseDate(yesterday());
          clear();
          onCancelEdit?.();
        },
      );
      return;
    }
    void save(
      () => onAdd(fields),
      () => {
        setMessage({ text: `저장했어요: ${summary}`, error: false });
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
          label={`${editing.place} 월 ${formatWon(editing.monthlyAmount)} × ${editing.months}개월`}
          onCancel={cancelEdit}
        />
      )}
      <fieldset disabled={readOnly} className="contents">
        <div className="entry-row entry-row-installment grid grid-cols-2 items-end gap-3 lg:grid-cols-[150px_1.4fr_120px_64px_1.3fr_1.5fr_1.6fr_auto]">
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
            maxLength={PLACE_MAX}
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
            maxLength={CONTENT_MAX}
            value={content}
            onChange={setContent}
            inputRef={contentRef}
            onKeyDown={enterSaves}
          />
          <Button type="submit" className="save-button max-lg:col-span-2">
            {editing ? '수정' : '저장'}
          </Button>
        </div>
      </fieldset>
      {readOnly ? (
        <p className="mt-3 text-sm text-muted-foreground">{DEMO_READ_ONLY}</p>
      ) : (
        <>
          <p className="hint mt-3 text-xs text-muted-foreground max-sm:hidden">
            구매일이 속한 기간이 1회차예요. 회차와 결제 후 잔액은 자동으로 계산돼요.
          </p>
          <StatusLine message={message} />
        </>
      )}
    </form>
  );
}
