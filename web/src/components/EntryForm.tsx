/**
 * 일시불 입력 폼. 매일 아침 "어제 쓴 카드 내역"을 키보드만으로 빠르게 넣는 것이 목표.
 *
 * 입력 흐름: 사용처 → Enter → 금액 → Enter → 카드(번호) → Enter → 카테고리(번호) → Enter → 내용 → Enter = 저장
 *   - 날짜는 기본값이 "어제"이고, 저장 뒤에도 날짜는 남겨서 같은 날 여러 건을 연달아 넣기 쉽다.
 *   - 어디서든 Ctrl+Enter = 저장, 수정 중 Esc = 수정 취소
 *
 * 수정 모드: 목록에서 "수정"을 누르면 editing으로 그 내역이 들어오고, 폼에 값이 채워진다.
 *           저장하면 onUpdate(같은 id로 덮어쓰기), 아니면 onAdd(새로 추가).
 */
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
  /** 사용자의 카드·카테고리 목록 (순서 = 번호) */
  cards: LabelOption[];
  categories: LabelOption[];
  /** 저장에 실패하면 오류를 던진다 */
  onAdd: (t: NewTransaction) => Promise<void>;
  /** 수정할 내역 (목록에서 "수정"을 누르면 들어옴) */
  editing?: Transaction | null;
  onUpdate: (t: Transaction) => Promise<void>;
  onCancelEdit?: () => void;
  /** 데모 계정: 칸과 버튼을 끈다 */
  readOnly?: boolean;
}

/** 일시불 입력·수정 */
export function EntryForm({ cards, categories, onAdd, editing, onUpdate, onCancelEdit, readOnly }: Props) {
  // 칸마다 상태 하나씩. 금액은 콤마가 붙은 글자(amountText)로 들고 있다
  const [date, setDate] = useState(yesterday);
  const [place, setPlace] = useState('');
  const [amountText, setAmountText] = useState('');
  const [card, setCard] = useState<CardName | null>(null);
  const [category, setCategory] = useState<CategoryName | null>(null);
  const [content, setContent] = useState('');
  const [message, setMessage] = useState<FormMessage | null>(null);
  const { save, blockWhileSaving } = useSave(setMessage);

  // ref: 실제 입력칸 DOM을 가리킨다. Enter로 다음 칸에 포커스를 옮길 때 쓴다
  const dateRef = useRef<HTMLInputElement>(null);
  const placeRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLInputElement>(null);

  // 폼이 처음 나타나면 사용처 칸에 커서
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

  // 검사 실패: 안내 문구를 빨갛게 보여 주고 문제 있는 칸으로 커서 이동
  const fail = (text: string, ref: RefObject<HTMLInputElement | null>) => {
    setMessage({ text, error: true });
    ref.current?.focus();
  };

  // 저장: 빈 칸 검사 → 수정이면 onUpdate, 새 내역이면 onAdd
  const submit = () => {
    if (!date) return fail('날짜를 입력해 주세요.', dateRef);
    if (!place.trim()) return fail('사용처를 입력해 주세요.', placeRef);
    if (!amount) return fail('금액을 입력해 주세요.', amountRef);
    if (amount > AMOUNT_MAX) return fail(`금액은 ${formatWon(AMOUNT_MAX)}까지 넣을 수 있어요.`, amountRef);
    if (!card) return fail('카드를 골라 주세요.', cardRef);
    if (!category) return fail('카테고리를 골라 주세요.', categoryRef);

    // 앞뒤 공백 정리한 저장용 값
    const fields = {
      date,
      place: place.trim(),
      amount,
      card,
      category,
      content: content.trim(),
    };
    if (editing) {
      void save(
        () => onUpdate({ ...editing, ...fields }),
        () => {
          setMessage({ text: `수정했어요: ${fields.place} ${formatWon(amount)}`, error: false });
          setDate(yesterday());
          clear();
          onCancelEdit?.();
        },
      );
      return;
    }
    void save(
      () => onAdd(fields),
      () => {
        setMessage({ text: `저장했어요: ${fields.place} ${formatWon(amount)}`, error: false });
        // 날짜만 남기고 초기화 → 사용처부터 다음 건 입력
        clear();
      },
    );
  };

  // Ctrl+Enter / 내용 칸 Enter 저장 (formKit.tsx 참고)
  const { onFormKeyDown, enterSaves } = useDeferredSubmit(submit);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };

  return (
    // Enter 처리를 직접 하므로 form 제출(onSubmit)은 저장 버튼 클릭용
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
        <EditBanner label={`${editing.place} ${formatWon(editing.amount)}`} onCancel={cancelEdit} />
      )}
      {/* PC(lg 이상)는 7칸 한 줄, 그보다 좁으면 2칸씩 */}
      <fieldset disabled={readOnly} className="contents">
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
            maxLength={PLACE_MAX}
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
            Enter: 다음 칸 · 카드/카테고리는 번호나 이름 일부 입력 후 Enter · 내용에서 Enter: 저장 · 어디서나
            Ctrl+Enter: 저장
          </p>
          <StatusLine message={message} />
        </>
      )}
    </form>
  );
}
