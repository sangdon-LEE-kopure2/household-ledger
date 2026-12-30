/**
 * 로그인·회원가입 화면. 한 화면에서 둘을 오간다 (입력한 이메일은 그대로 남는다).
 * 칸 검사는 여기서 먼저 하고, 틀린 비밀번호·가입된 이메일·횟수 제한은 서버가 보낸 문구를 보여 준다.
 */
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Loader2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { errorText, login, signup, type AuthResult } from '../api/client';

/** 서버 규칙과 같다 (api/src/auth/auth.dto.ts) */
const PASSWORD_MIN = 10;
const PASSWORD_MAX = 128;

type Field = 'email' | 'password';

interface Props {
  /** 로그인이 만료됐을 때 등 위에 보여 줄 안내 */
  notice?: string;
  onEnter: (result: AuthResult) => void;
}

export function AuthScreen({ notice, onEnter }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // field가 없으면 특정 칸이 아닌 전체 오류 (틀린 로그인, 연결 실패 등)
  const [error, setError] = useState<{ text: string; field?: Field } | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const isSignup = mode === 'signup';
  const title = isSignup ? '회원가입' : '로그인';

  const fail = (text: string, field: Field) => {
    setError({ text, field });
    (field === 'email' ? emailRef : passwordRef).current?.focus();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const mail = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(mail))
      return fail('이메일을 name@example.com 형식으로 입력해 주세요.', 'email');
    if (!password) return fail('비밀번호를 입력해 주세요.', 'password');
    if (isSignup && password.length < PASSWORD_MIN)
      return fail(`비밀번호는 ${PASSWORD_MIN}자 이상이어야 해요. (지금 ${password.length}자)`, 'password');

    setError(null);
    setBusy(true);
    try {
      const result = isSignup
        ? await signup({ email: mail, password, ...(name.trim() ? { name: name.trim() } : {}) })
        : await login({ email: mail, password });
      onEnter(result);
    } catch (err) {
      setError({ text: errorText(err) });
      setBusy(false);
      passwordRef.current?.focus();
      passwordRef.current?.select();
    }
  };

  const switchMode = () => {
    setMode(isSignup ? 'login' : 'signup');
    setPassword('');
    setError(null);
    emailRef.current?.focus();
  };

  return (
    <main className="auth-screen mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 px-4 py-10">
      <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
        <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Wallet className="size-4" aria-hidden />
        </span>
        가계부
      </h1>

      {notice && !error && (
        <p className="rounded-lg border border-highlight-border bg-highlight px-3 py-2 text-sm" role="status">
          {notice}
        </p>
      )}

      <form
        className="flex flex-col gap-4 rounded-xl border bg-card p-5 shadow-xs"
        onSubmit={submit}
        noValidate
        aria-busy={busy}
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        {isSignup && (
          <AuthField id="a-name" label="이름 (선택)" hint="비우면 이메일 앞부분을 써요.">
            <Input
              id="a-name"
              autoComplete="nickname"
              maxLength={30}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-describedby="a-name-hint"
            />
          </AuthField>
        )}
        <AuthField id="a-email" label="이메일" error={error?.field === 'email' ? error.text : undefined}>
          <Input
            id="a-email"
            ref={emailRef}
            type="email"
            autoFocus
            autoComplete="username"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={error?.field === 'email'}
            aria-describedby="a-email-hint"
          />
        </AuthField>
        <AuthField
          id="a-password"
          label="비밀번호"
          hint={isSignup ? `${PASSWORD_MIN}자 이상으로 정해 주세요.` : undefined}
          error={error?.field === 'password' ? error.text : undefined}
        >
          <Input
            id="a-password"
            ref={passwordRef}
            type="password"
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            maxLength={PASSWORD_MAX}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error?.field === 'password'}
            aria-describedby="a-password-hint"
          />
        </AuthField>

        {error && !error.field && (
          <p className="auth-error text-sm text-destructive" role="alert">
            {error.text}
          </p>
        )}

        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />}
          {busy ? '확인하는 중…' : title}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {isSignup ? '이미 계정이 있나요?' : '계정이 없나요?'}{' '}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 underline"
            onClick={switchMode}
            disabled={busy}
          >
            {isSignup ? '로그인' : '회원가입'}
          </Button>
        </p>
      </form>

      {!isSignup && (
        <section className="demo-guide px-1 text-sm text-muted-foreground" aria-label="데모 계정 안내">
          <h2 className="mb-1 font-medium text-foreground">가입하지 않고 둘러보기</h2>
          <p>
            샘플 내역이 든 데모 계정으로 로그인해 보세요. 읽기 전용이라 입력과 수정은 막혀 있어요. 데모
            이메일과 비밀번호는 포트폴리오 소개 글에 있어요.
          </p>
        </section>
      )}
    </main>
  );
}

// 라벨 + 입력칸 + 안내(오류가 있으면 오류로 바뀜)
function AuthField(props: { id: string; label: string; hint?: string; error?: string; children: ReactNode }) {
  const { id, label, hint, error, children } = props;
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <p
        id={`${id}-hint`}
        className={error ? 'text-sm text-destructive' : 'text-xs text-muted-foreground empty:hidden'}
        aria-live="polite"
      >
        {error ?? hint}
      </p>
    </div>
  );
}
