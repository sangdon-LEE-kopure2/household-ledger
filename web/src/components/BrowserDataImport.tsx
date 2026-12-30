/**
 * 로그인 전에 이 브라우저에 저장해 둔 가계부를 계정으로 옮길지 묻는 화면.
 * 계정이 비어 있고 옮길 내역이 있을 때만 나온다 (데모 계정에는 안 나옴). 누르기 전에는 아무것도 보내지 않는다.
 * 옮긴 뒤에도 브라우저의 원본은 지우지 않는다.
 */
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { errorText } from '../api/client';
import type { ImportResult } from '../storage';
import type { BrowserLedger } from '../storage/browserData';

interface Props {
  ledgers: BrowserLedger[];
  accountEmail: string;
  onImport: (ledger: BrowserLedger) => Promise<ImportResult>;
  /** 이번에는 넘어가고 다음에 로그인하면 다시 묻는다 */
  onLater: () => void;
  /** 이 계정에서는 다시 묻지 않는다 */
  onNever: () => void;
  /** 결과를 확인하고 가계부로 */
  onDone: () => void;
}

const counts = ({
  transactions,
  installments,
  fixedExpenses,
}: { [k in keyof ImportResult['added']]: number }) =>
  `일시불 ${transactions}건 · 할부 ${installments}건 · 고정지출 ${fixedExpenses}건`;

export function BrowserDataImport({ ledgers, accountEmail, onImport, onLater, onNever, onDone }: Props) {
  const [pickedId, setPickedId] = useState(ledgers[0].id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const picked = ledgers.find((l) => l.id === pickedId) ?? ledgers[0];

  // 로그인 폼에서 누른 Enter가 이어져 가져오기가 눌리지 않게, 버튼이 아니라 제목에 포커스를 둔다
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => titleRef.current?.focus(), [result]);

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      setResult(await onImport(picked));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };

  const title = (text: string) => (
    <h1 ref={titleRef} tabIndex={-1} className="text-lg font-semibold outline-none">
      {text}
    </h1>
  );

  return (
    <main className="browser-import mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-4 py-10">
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 text-sm shadow-xs" aria-busy={busy}>
        {result ? (
          <>
            {title('계정으로 가져왔어요')}
            <p>{counts(result.added)}</p>
            {result.errors.length > 0 && (
              <div className="import-errors rounded-lg border border-destructive/40 p-3" role="alert">
                <p className="mb-1 font-medium text-destructive">
                  {result.errors.length}건은 값이 올바르지 않아 빠졌어요. 직접 입력해 주세요.
                </p>
                <ul className="max-h-40 list-disc overflow-auto pl-5">
                  {result.errors.map((e, i) => (
                    <li key={i}>{e}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-muted-foreground">브라우저에 있던 원본은 지우지 않았어요.</p>
            <Button type="button" className="self-start" onClick={onDone}>
              가계부 보기
            </Button>
          </>
        ) : (
          <>
            {title('이 브라우저에 있던 가계부를 가져올까요?')}
            <p>
              로그인하기 전에 쓰던 내역이 이 브라우저에 남아 있어요. 가져오면 <strong>{accountEmail}</strong>{' '}
              계정에 저장돼서 다른 기기에서도 볼 수 있어요.
            </p>
            <fieldset className="flex flex-col gap-2" disabled={busy}>
              <legend className="mb-2 text-xs text-muted-foreground">
                {ledgers.length > 1 ? '가져올 가계부 (하나만 고를 수 있어요)' : '가져올 가계부'}
              </legend>
              {ledgers.map((l) => (
                <label
                  key={l.id}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2',
                    l.id === picked.id && 'border-ring bg-muted',
                  )}
                >
                  <input
                    type="radio"
                    name="browser-ledger"
                    className="size-4 accent-primary"
                    checked={l.id === picked.id}
                    onChange={() => setPickedId(l.id)}
                  />
                  <span>
                    <span className="block font-medium">{l.name}</span>
                    <span className="text-xs text-muted-foreground tabular">
                      {counts({
                        transactions: l.file.transactions.length,
                        installments: l.file.installments.length,
                        fixedExpenses: l.file.fixedExpenses.length,
                      })}
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="text-muted-foreground">
              카드·카테고리 목록과 기간 설정도 같이 옮겨요. 브라우저에 있는 원본은 지우지 않아요.
            </p>
            {error && (
              <p className="text-destructive" role="alert">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" className="import-button" onClick={run} disabled={busy}>
                {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
                {busy ? '가져오는 중…' : '가져오기'}
              </Button>
              <Button type="button" variant="outline" onClick={onLater} disabled={busy}>
                나중에
              </Button>
              <Button type="button" variant="ghost" onClick={onNever} disabled={busy}>
                다시 묻지 않기
              </Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
