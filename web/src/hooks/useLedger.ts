/**
 * 로그인한 계정의 내역(일시불·할부·고정지출)을 읽고 바꾸는 훅.
 * 서버와 맞추는 규칙(먼저 화면에 반영, 실패하면 되돌리기)은 storage/ledgerSync.ts에 있다.
 * 여기 있는 목록은 "전체 기간"이다. 이번 기간만 고르는 건 LedgerApp에서 shared 함수로 한다.
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { errorText } from '../api/client';
import { createLedgerSync, type LedgerStore } from '../storage';

export type LoadState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

/** store는 계정마다 하나. 계정이 바뀌면 LedgerApp이 key로 새로 만들어진다 */
export function useLedger(store: LedgerStore) {
  const [sync] = useState(() => createLedgerSync(store));
  const data = useSyncExternalStore(sync.subscribe, sync.getData);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });

  const reload = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      await sync.reload();
      setLoad({ status: 'ready' });
    } catch (e) {
      setLoad({ status: 'error', message: errorText(e) });
    }
  }, [sync]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** 내역 전체가 바뀌는 쓰기(이름 바꾸기·가져오기)를 하고 다시 읽는다. 쓰기가 실패하면 오류를 던진다 */
  const writeThenReload = async <R>(job: () => Promise<R>): Promise<R> => {
    const result = await sync.write(job);
    // 저장은 됐으니, 다시 읽기만 실패한 것은 "다시 시도" 화면으로 알린다
    await sync.reload().catch((e) => setLoad({ status: 'error', message: errorText(e) }));
    return result;
  };

  return { data, load, reload, sync, writeThenReload };
}
