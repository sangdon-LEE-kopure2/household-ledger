/**
 * 헤더 오른쪽 버튼들: 캡처로 가져오기 / 가져오기 / 내보내기.
 * - 내보내기: 고른 사용자의 내역 전체를 JSON 파일로 내려받는다 (백업용).
 * - 가져오기: JSON 파일을 읽어 지금 사용자에 덧붙인다. 이미 있는 내역(같은 날짜·사용처·금액 등)은 건너뛴다.
 * 파일 모양 검사와 변환은 shared/ledgerFile.ts가 한다. 실제 가계부 파일은 git에 올리지 않는다(private/ 폴더).
 */
import { useRef, useState } from 'react';
import { Download, ImagePlus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  fixedKey,
  instKey,
  parseLedgerFile,
  toLedgerFile,
  txKey,
  toDateString,
  type LedgerFile,
  type FixedExpense,
  type Installment,
  type Transaction,
} from '@household-ledger/shared';

interface Props {
  profileName: string;
  data: { transactions: Transaction[]; installments: Installment[]; fixedExpenses: FixedExpense[] };
  /** 가져온 뒤, 목록에 없어서 새로 추가한 카드·카테고리 이름을 돌려준다 */
  onImport: (data: LedgerFile) => Promise<{ cards: string[]; categories: string[] }>;
  /** 캡처로 가져오기(무료 OCR) 창 열기 */
  onOpenScreenshot: () => void;
}

/** JSON 파일로 가져오기 / 내보내기 (백업, 다른 사용자·기기로 옮기기) */
export function DataTools({ profileName, data, onImport, onOpenScreenshot }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  // 가져오기 처리: 읽기·검사 → 중복 빼기 → 저장 → 결과 안내
  const handleFile = async (file: File) => {
    const { data: parsed, errors } = parseLedgerFile(await file.text());
    // 이미 있는 내역의 '비교용 키' 모음. 같은 키는 같은 내역으로 본다
    const have = new Set([
      ...data.transactions.map(txKey),
      ...data.installments.map(instKey),
      ...data.fixedExpenses.map(fixedKey),
    ]);
    const fresh: LedgerFile = {
      transactions: parsed.transactions.filter((t) => !have.has(txKey(t))),
      installments: parsed.installments.filter((t) => !have.has(instKey(t))),
      fixedExpenses: parsed.fixedExpenses.filter((t) => !have.has(fixedKey(t))),
    };
    const addedLabels = await onImport(fresh);

    const all = parsed.transactions.length + parsed.installments.length + parsed.fixedExpenses.length;
    const added = fresh.transactions.length + fresh.installments.length + fresh.fixedExpenses.length;
    const parts = [
      `"${profileName}"에 가져왔어요: 일시불 ${fresh.transactions.length}, 할부 ${fresh.installments.length}, 고정지출 ${fresh.fixedExpenses.length}건.`,
    ];
    const newNames = [...addedLabels.cards, ...addedLabels.categories];
    if (newNames.length)
      parts.push(
        `목록에 없던 ${newNames.join(', ')}을(를) 회색으로 추가했어요 (카드·카테고리에서 색을 바꿀 수 있어요).`,
      );
    if (all > added) parts.push(`이미 있는 ${all - added}건은 건너뛰었어요.`);
    if (errors.length) parts.push(`오류 ${errors.length}건: ${errors.slice(0, 3).join(', ')}`);
    setMessage(parts.join(' '));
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
      >
        <ImagePlus />
        캡처로 가져오기
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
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
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />
      {message && (
        <span className="data-message basis-full text-right text-xs text-muted-foreground">{message}</span>
      )}
    </div>
  );
}
