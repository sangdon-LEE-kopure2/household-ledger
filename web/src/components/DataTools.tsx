import { useRef, useState } from 'react';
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
  onImport: (data: LedgerFile) => Promise<void>;
}

/** JSON 파일로 가져오기 / 내보내기 (백업, 다른 사용자·기기로 옮기기) */
export function DataTools({ profileName, data, onImport }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');

  const handleFile = async (file: File) => {
    const { data: parsed, errors } = parseLedgerFile(await file.text());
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
    await onImport(fresh);

    const all = parsed.transactions.length + parsed.installments.length + parsed.fixedExpenses.length;
    const added = fresh.transactions.length + fresh.installments.length + fresh.fixedExpenses.length;
    const parts = [
      `"${profileName}"에 가져왔어요: 일시불 ${fresh.transactions.length}, 할부 ${fresh.installments.length}, 고정지출 ${fresh.fixedExpenses.length}건.`,
    ];
    if (all > added) parts.push(`이미 있는 ${all - added}건은 건너뛰었어요.`);
    if (errors.length) parts.push(`오류 ${errors.length}건: ${errors.slice(0, 3).join(', ')}`);
    setMessage(parts.join(' '));
  };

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
    <div className="data-tools">
      <button type="button" onClick={() => fileRef.current?.click()}>
        가져오기
      </button>
      <button type="button" onClick={exportFile} disabled={empty}>
        내보내기
      </button>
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
      {message && <span className="data-message">{message}</span>}
    </div>
  );
}
