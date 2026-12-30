import { useEffect, useMemo, useRef, useState } from 'react';
import {
  formatAmount,
  formatWon,
  parseStatementText,
  screenshotKey,
  toScreenshotRows,
  toDateString,
  type LabelOption,
  type NewTransaction,
  type ScreenshotRow,
  type Transaction,
} from '@household-ledger/shared';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OcrError, readImages } from '@/lib/ocr';
import { listCard, listTable, numCell, panel } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { saveErrorText } from '../api/client';

interface Props {
  cards: readonly LabelOption[];
  categories: readonly LabelOption[];
  /** 이미 입력한 일시불 (같은 줄은 처음부터 체크를 빼 두고, 카테고리 추천에도 쓴다) */
  existing: readonly Transaction[];
  onSave: (items: NewTransaction[]) => Promise<void>;
  onClose: () => void;
}

// 올린 캡처 한 장 (미리보기용 임시 주소 url 포함)
interface Picked {
  key: string;
  file: Blob;
  url: string;
}

// 미리보기 표의 한 줄: 읽은 값 + 저장할지(keep) + 이미 있는 내역인지(dup)
interface Row extends ScreenshotRow {
  key: string;
  keep: boolean;
  dup: boolean;
}

// 한 번에 올릴 수 있는 캡처 수
const MAX_IMAGES = 5;

const selectClass =
  'h-8 w-full min-w-20 rounded-md border border-input bg-background px-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive';

/**
 * 캡처로 가져오기: 토스 "○월에 쓴 돈" 같은 결제 내역 캡처의 글자를 브라우저 안에서 읽고(OCR, 무료),
 * 미리보기에서 확인·수정한 줄만 일시불로 저장한다. 캡처는 저장하지도, 밖으로 보내지도 않는다.
 */
export function ScreenshotImport({ cards, categories, existing, onSave, onClose }: Props) {
  // images: 올린 캡처, rows: 읽은 결과(null이면 아직 안 읽음), dropped: 못 읽고 버린 줄 수
  // reading/progress: 읽는 중 표시, alive: 창이 닫혔는지 (닫힌 뒤 늦게 끝난 결과는 버린다)
  const [images, setImages] = useState<Picked[]>([]);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [dropped, setDropped] = useState(0);
  const [reading, setReading] = useState(false);
  const [progress, setProgress] = useState<{ p: number; status: 'loading' | 'reading' } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const alive = useRef(true);

  // 파일 선택·붙여넣기·끌어 놓기 모두 여기로. 이미지만, 최대 5장까지
  const addFiles = async (files: File[]) => {
    const imgs = files.filter((f) => f.type.startsWith('image/'));
    if (!imgs.length) return;
    setError('');
    const room = MAX_IMAGES - images.length;
    if (imgs.length > room) setError(`캡처는 한 번에 ${MAX_IMAGES}장까지 올릴 수 있어요.`);
    const picked = imgs.slice(0, Math.max(0, room)).map((f) => ({
      key: crypto.randomUUID(),
      file: f,
      url: URL.createObjectURL(f),
    }));
    setImages((prev) => [...prev, ...picked]);
  };

  // Ctrl+V로 캡처 붙여넣기 (창이 열려 있는 동안)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.some((f) => f.type.startsWith('image/'))) {
        e.preventDefault();
        void addFiles(files);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  // 개발 모드(StrictMode)는 effect를 한 번 껐다 다시 켜므로, 켤 때마다 true로 되돌린다
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  // 미리보기 임시 주소 정리 (메모리 해제)
  useEffect(() => () => images.forEach((i) => URL.revokeObjectURL(i.url)), [images]);

  // 글자 읽기 → 내역 줄로 바꾸기
  //   1) lib/ocr.ts가 캡처마다 글자(text)를 읽는다
  //   2) shared parseStatementText가 글자에서 날짜·사용처·금액·카드 줄을 찾는다
  //   3) shared toScreenshotRows가 카드·카테고리를 사용자 목록에 맞춰 고르고, 예전 내역으로 카테고리를 추천한다
  //   4) 이미 입력한 내역(dup)과 계좌에서 나간 돈(account)은 처음부터 체크를 빼 둔다
  const read = async () => {
    if (!images.length || reading) return;
    setReading(true);
    setError('');
    setProgress({ p: 0, status: 'loading' });
    try {
      const texts = await readImages(
        images.map((i) => i.file),
        (p, status) => alive.current && setProgress({ p, status }),
      );
      if (!alive.current) return;
      const today = toDateString(new Date());
      const labels = { cards: cards.map((c) => c.name), categories: categories.map((c) => c.name) };
      const have = new Set(existing.map(screenshotKey));
      const fromEarlier = new Set<string>();
      const out: Row[] = [];
      let lost = 0;
      for (const text of texts) {
        const { rows: got, dropped: d } = toScreenshotRows(
          parseStatementText(text, today),
          labels,
          today,
          existing,
        );
        lost += d;
        const keys = got.map(screenshotKey);
        got.forEach((r, i) => {
          // 캡처 여러 장에 같은 줄이 겹쳐 찍힌 것은 한 번만
          if (fromEarlier.has(keys[i])) return;
          const dup = have.has(keys[i]);
          out.push({ ...r, key: crypto.randomUUID(), keep: !dup && !r.account, dup });
        });
        keys.forEach((k) => fromEarlier.add(k));
      }
      setRows(out);
      setDropped(lost);
    } catch (e) {
      if (alive.current)
        setError(e instanceof OcrError ? e.message : '캡처의 글자를 읽지 못했어요. 다시 시도해 주세요.');
    } finally {
      if (alive.current) {
        setReading(false);
        setProgress(null);
      }
    }
  };

  // 미리보기 한 줄 고치기
  const update = (key: string, patch: Partial<Row>) =>
    setRows((prev) => prev && prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  // 체크된 줄, 빈 칸이 있는 줄 수, 저장할 합계
  const kept = useMemo(() => rows?.filter((r) => r.keep) ?? [], [rows]);
  const invalid = (r: Row) => !r.card || !r.category || !r.place.trim() || !(r.amount > 0) || !r.date;
  const missing = kept.filter(invalid).length;
  const total = kept.reduce((s, r) => s + (r.amount > 0 ? r.amount : 0), 0);

  // 빈 칸이 하나라도 있으면 저장하지 않는다 (버튼에 안내)
  const save = async () => {
    if (!kept.length || missing || saving) return;
    setError('');
    setSaving(true);
    try {
      await onSave(
        kept.map((r) => ({
          date: r.date,
          place: r.place.trim(),
          amount: r.amount,
          card: r.card!,
          category: r.category!,
          content: r.content.trim(),
        })),
      );
      onClose();
    } catch (e) {
      setError(saveErrorText(e));
      setSaving(false);
    }
  };

  return (
    <section className={cn(panel, 'screenshot-import')} aria-label="캡처로 가져오기">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold">캡처로 가져오기</h3>
          <p className="text-xs text-muted-foreground">
            토스 &lsquo;○월에 쓴 돈&rsquo; 같은 결제 내역 화면을 캡처해서 올리면 글자를 읽어 와요. 확인한 줄만
            일시불로 저장돼요. 캡처는 이 브라우저 안에서만 읽고, 저장하거나 밖으로 보내지 않아요.
          </p>
        </div>
        <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="닫기">
          <X />
        </Button>
      </div>

      {!rows && (
        <>
          <div
            className="shot-drop flex flex-wrap items-center gap-2 rounded-lg border border-dashed bg-card/60 p-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void addFiles([...e.dataTransfer.files]);
            }}
          >
            {images.map((img) => (
              <span key={img.key} className="relative">
                <img src={img.url} alt="올린 캡처" className="h-24 w-auto rounded-md border object-cover" />
                <button
                  type="button"
                  className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs hover:text-foreground"
                  onClick={() => setImages((prev) => prev.filter((i) => i.key !== img.key))}
                  aria-label="캡처 빼기"
                  disabled={reading}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
            {images.length < MAX_IMAGES && (
              <Button
                type="button"
                variant="outline"
                className="h-24 flex-col gap-1 text-xs"
                onClick={() => fileRef.current?.click()}
                disabled={reading}
              >
                <ImagePlus className="size-5" />
                캡처 고르기
              </Button>
            )}
            <p className="basis-full text-[11px] text-muted-foreground">
              Ctrl+V로 붙여넣거나 여기로 끌어다 놓아도 돼요. 한 번에 {MAX_IMAGES}장까지.
            </p>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              multiple
              hidden
              onChange={(e) => {
                void addFiles([...(e.target.files ?? [])]);
                e.target.value = '';
              }}
            />
          </div>
          <div className="mt-3 flex items-center gap-2">
            <Button type="button" className="read-button" onClick={read} disabled={!images.length || reading}>
              {reading && <Loader2 className="animate-spin" />}
              {!reading
                ? '글자 읽기'
                : progress?.status === 'loading'
                  ? `읽기 준비 중… ${Math.round((progress.p ?? 0) * 100)}% (처음 한 번만 오래 걸려요)`
                  : `읽는 중… ${Math.round((progress?.p ?? 0) * 100)}%`}
            </Button>
          </div>
        </>
      )}

      {error && (
        <p role="alert" className="shot-error mt-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {rows && (
        <>
          {rows.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-card/60 px-4 py-6 text-center text-sm text-muted-foreground">
              읽어 온 결제 내역이 없어요. 결제 목록이 보이게 캡처해 주세요.
            </p>
          ) : (
            <div className={cn(listCard, 'overflow-x-auto')}>
              {/* 미리보기 표는 위쪽 고정 영역보다 위에 있으므로, 머리줄은 화면 맨 위(0)에 붙인다 */}
              <table className={cn(listTable, '[&_thead_th]:top-0', 'shot-table')}>
                <thead>
                  <tr>
                    <th className="w-10 text-center!">저장</th>
                    <th>날짜</th>
                    <th>사용처</th>
                    <th className="num">금액</th>
                    <th>카드</th>
                    <th>카테고리</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className={cn('shot-row', !r.keep && 'opacity-60')}>
                      <td className="w-10 text-center">
                        <input
                          type="checkbox"
                          className="shot-keep size-4 accent-primary"
                          checked={r.keep}
                          onChange={(e) => update(r.key, { keep: e.target.checked })}
                          aria-label={`${r.place} 저장`}
                        />
                      </td>
                      <td>
                        <Input
                          type="date"
                          className="h-8 w-36"
                          value={r.date}
                          onChange={(e) => update(r.key, { date: e.target.value })}
                          aria-label="날짜"
                        />
                      </td>
                      <td>
                        <Input
                          className="h-8 min-w-32"
                          value={r.place}
                          maxLength={100}
                          onChange={(e) => update(r.key, { place: e.target.value })}
                          aria-label="사용처"
                        />
                        {r.dup && (
                          <span className="shot-dup text-[11px] text-muted-foreground">이미 입력한 내역</span>
                        )}
                        {r.account && (
                          <span className="shot-account text-[11px] text-muted-foreground">
                            계좌에서 나간 돈 (카드 결제 아님)
                          </span>
                        )}
                      </td>
                      <td className={numCell}>
                        <Input
                          className="h-8 w-28 text-right tabular"
                          inputMode="numeric"
                          onFocus={(e) => e.target.select()}
                          value={r.amount ? formatAmount(r.amount) : ''}
                          onChange={(e) =>
                            update(r.key, { amount: Number(e.target.value.replace(/\D/g, '')) || 0 })
                          }
                          aria-label="금액"
                        />
                      </td>
                      <td>
                        <select
                          className={cn(selectClass, 'shot-card')}
                          value={r.card ?? ''}
                          aria-invalid={r.keep && !r.card}
                          onChange={(e) => update(r.key, { card: e.target.value || null })}
                          aria-label="카드"
                          title={r.cardText ? `캡처에 적힌 카드: ${r.cardText}` : undefined}
                        >
                          <option value="">{r.cardText ? `고르기 (${r.cardText})` : '고르기'}</option>
                          {cards.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className={cn(selectClass, 'shot-category')}
                          value={r.category ?? ''}
                          aria-invalid={r.keep && !r.category}
                          onChange={(e) => update(r.key, { category: e.target.value || null })}
                          aria-label="카테고리"
                        >
                          <option value="">고르기</option>
                          {categories.map((c) => (
                            <option key={c.name} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            글자를 자동으로 읽은 거라 틀릴 수 있어요. 사용처·금액·날짜를 한 번 확인해 주세요. 카테고리는
            예전에 같은 사용처로 입력한 것을 채웠어요.
            {dropped > 0 && ` 날짜나 금액을 알아볼 수 없는 ${dropped}줄은 뺐어요.`}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              className="shot-save"
              onClick={save}
              disabled={!kept.length || missing > 0 || saving}
            >
              {saving && <Loader2 className="animate-spin" />}
              {kept.length}건 저장 · {formatWon(total)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setRows(null);
                setDropped(0);
              }}
            >
              다시 올리기
            </Button>
            {missing > 0 && (
              <span className="shot-missing text-xs text-destructive">
                카드·카테고리를 골라야 하는 줄이 {missing}개 있어요.
              </span>
            )}
          </div>
        </>
      )}
    </section>
  );
}
