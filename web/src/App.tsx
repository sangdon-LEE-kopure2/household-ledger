/**
 * App — 로그인 상태에 따라 보여 줄 화면을 고른다.
 *   확인 중 → 로딩 / 로그인 전 → AuthScreen / 서버 연결 실패 → 다시 시도 / 로그인됨 → LedgerApp(가계부)
 * 로그인 확인과 토큰은 hooks/useSession이 맡는다.
 */
import { AuthScreen } from './components/AuthScreen';
import { FullPageLoading, LoadError } from './components/Feedback';
import { useSession } from './hooks/useSession';
import { LedgerApp } from './LedgerApp';

export default function App() {
  const { session, recheck, enter, logout, setMe } = useSession();

  switch (session.status) {
    case 'checking':
      return <FullPageLoading />;
    case 'guest':
      return <AuthScreen notice={session.notice} onEnter={enter} />;
    case 'error':
      return (
        <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
          <LoadError message={session.message} onRetry={recheck} />
        </main>
      );
    case 'in':
      // key: 계정이 바뀌면 화면을 처음부터 새로 만든다 (앞 계정의 내역이나 입력 중이던 값이 남지 않게)
      return (
        <LedgerApp key={session.me.id} me={session.me} api={session.api} setMe={setMe} onLogout={logout} />
      );
  }
}
