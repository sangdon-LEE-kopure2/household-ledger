/**
 * 헤더 오른쪽 버튼들: 캡처로 가져오기 / 가져오기 / 내보내기.
 * - 내보내기: 이 계정의 내역 전체를 JSON 파일로 내려받는다 (백업용).
 * - 가져오기: JSON 파일을 서버로 보내 이 계정에 덧붙인다. 이미 있는 내역(같은 날짜·사용처·금액 등)은 건너뛴다.
 * 파일 모양 검사와 변환은 서버가 shared/ledgerFile.ts로 한다. 실제 가계부 파일은 git에 올리지 않는다(private/ 폴더).
 */
import { useRef, useState } from 'react';
import { Download, ImagePlus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { errorText } from '../api/client';
import type { ImportResult } from '../storage';
import {
  toLedgerFile,
  toDateString,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';

/** 가져오기 결과를 한 줄로 */
export function importSummary({ added, addedLabels, skipped, errors }: ImportResult): string {
  const parts = [
    `가져왔어요: 일시불 ${added.transactions}, 할부 ${added.installments}, 고정지출 ${added.fixedExpenses}건.`,
  ];
  const names = [...addedLabels.cards, ...addedLabels.categories];
  if (names.length)
    parts.push(
      `목록에 없던 ${names.join(', ')}을(를) 회색으로 추가했어요 (카드·카테고리에서 색을 바꿀 수 있어요).`,
    );
  if (skipped) parts.push(`이미 있는 ${skipped}건은 건너뛰었어요.`);
  if (errors.length) parts.push(`오류 ${errors.length}건: ${errors.slice(0, 3).join(', ')}`);
  return parts.join(' ');
}

interface Props {
  profileName: string;
  data: { transactions: Transaction[]; installments: Installment[]; fixedExpenses: FixedExpense[] };
  /** 서버로 보내 저장한다. 실패하면 오류를 던진다 */
  onImport: (file: unknown) => Promise<ImportResult>;
  /** 캡처로 가져오기(무료 OCR) 창 열기 */
  onOpenScreenshot: () => void;
  /** 데모 계정이면 가져오기를 끈다 (내보내기는 된다) */
  readOnly: boolean;
}

/** JSON 파일로 가져오기 / 내보내기 (백업, 다른 사용자·기기로 옮기기) */
export function DataTools({ profileName, data, onImport, onOpenScreenshot, readOnly }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // 가져오기 처리: JSON인지만 보고 서버로 보낸다. 형식 검사·중복 빼기·없는 카드 추가는 서버가 한다 (POST /import)
  const handleFile = async (file: File) => {
    setMessage({ text: '가져오는 중…', error: false });
    setBusy(true);
    try {
      let json: unknown;
      try {
        json = JSON.parse(await file.text());
      } catch {
        return setMessage({
          text: 'JSON 형식이 아니에요. 이 앱에서 내보낸 파일인지 확인해 주세요.',
          error: true,
        });
      }
      setMessage({ text: importSummary(await onImport(json)), error: false });
    } catch (e) {
      setMessage({ text: `가져오지 못했어요. ${errorText(e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };

  // 브라우저에서 파일 내려받기: 데이터 → Blob → 임시 주소 → 보이지 않는 링크 클릭 → 주소 해제
  const exportFile = () => {
    const blob = new Blob([toLedgerFile(data)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `가계부-${profileName}-${toDateString(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const empty = !data.transactions.length && !data.installments.length && !data.fixedExpenses.length;

  return (
    <div className="data-tools contents text-sm">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="screenshot-button"
        onClick={onOpenScreenshot}
        disabled={readOnly}
      >
        <ImagePlus />
        캡처로 가져오기
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => fileRef.current?.click()}
        disabled={readOnly || busy}
      >
        <Upload />
        가져오기
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={exportFile} disabled={empty}>
        <Download />
        내보내기
      </Button>
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFile(file);
          e.target.value = '';
        }}
      />
      {message && (
        <span
          role="status"
          className={cn(
            'data-message basis-full text-right text-xs',
            message.error ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {message.text}
        </span>
      )}
    </div>
  );
}
