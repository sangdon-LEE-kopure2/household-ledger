/** 상태 안내 부품: 로딩, 읽기 실패, 빈 가계부, 데모 안내, 오류 알림 */
import { Eye, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { emptyText } from '@/lib/ui';

/** 데모 계정에서 입력을 막았을 때 쓰는 문구 (서버의 403 문구와 같은 말로 시작) */
export const DEMO_READ_ONLY = '데모 계정은 읽기 전용이에요.';

/** 앱을 열 때 로그인 확인 중 */
export function FullPageLoading() {
  return (
    <main
      className="flex min-h-dvh items-center justify-center gap-2 px-4 text-sm text-muted-foreground"
      role="status"
    >
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      불러오는 중이에요. 서버가 쉬고 있었으면 1분쯤 걸릴 수 있어요.
    </main>
  );
}

/** 서버에서 읽지 못했을 때: 이유 + 다시 시도 */
export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      className="load-error rounded-xl border bg-card px-4 py-8 text-center text-sm shadow-xs"
      role="alert"
    >
      <p className="mb-3">{message}</p>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        다시 시도
      </Button>
    </div>
  );
}

/** 내역을 읽는 동안 요약·목록 자리를 채운다 (0원이나 "내역 없음"으로 잘못 보이지 않게) */
export function LedgerSkeleton() {
  return (
    <div className="ledger-loading flex flex-col gap-4" role="status">
      <span className="sr-only">내역을 불러오는 중이에요.</span>
      {['h-44', 'h-28', 'h-56'].map((h) => (
        <div key={h} className={`${h} animate-pulse rounded-xl border bg-muted motion-reduce:animate-none`} />
      ))}
    </div>
  );
}

/** 계정에 내역이 하나도 없을 때 (이번 기간만 빈 것은 목록이 따로 안내한다) */
export function EmptyLedger({ readOnly }: { readOnly: boolean }) {
  return (
    <div className={emptyText}>
      <p className="mb-1 font-medium text-foreground">아직 입력한 내역이 없어요.</p>
      {!readOnly && (
        <p>
          위 칸을 채우고 Enter를 누르면 첫 내역이 저장돼요. 예전 파일이 있으면 위쪽 “가져오기”로 넣을 수
          있어요.
        </p>
      )}
    </div>
  );
}

/** 데모 계정일 때 헤더 아래에 늘 보이는 안내 */
export function DemoBanner() {
  return (
    <p
      className="demo-banner mb-4 flex items-start gap-2 rounded-lg border bg-card px-3 py-2 text-sm"
      role="status"
    >
      <Eye className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span>
        <strong className="font-semibold">{DEMO_READ_ONLY}</strong> 샘플 내역을 둘러볼 수 있어요. 직접 입력해
        보려면 로그아웃한 뒤 회원가입해 주세요.
      </span>
    </p>
  );
}

/** 목록에서 바꾼 것이 저장되지 않았을 때. 스크롤 위치와 관계없이 보이게 화면 아래에 고정하고, 닫을 때까지 남긴다 */
export function ErrorToast({ message, onClose }: { message: string; onClose: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4" role="alert">
      {message && (
        <div className="error-toast pointer-events-auto flex max-w-lg items-center gap-3 rounded-lg border border-destructive/40 bg-card py-2 pr-2 pl-4 text-sm shadow-lg">
          <span className="text-destructive">{message}</span>
          <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="알림 닫기">
            <X />
          </Button>
        </div>
      )}
    </div>
  );
}
