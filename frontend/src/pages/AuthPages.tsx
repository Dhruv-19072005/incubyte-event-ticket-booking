import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api';
import { TicketIcon } from '../components/icons';
import { useAuth } from '../context/AuthContext';

function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border border-line bg-stub md:grid-cols-[1fr_1.1fr]">
      <div className="flex flex-col justify-between gap-10 bg-ultra p-8 text-white md:p-10">
        <TicketIcon width={40} height={40} className="text-marigold" />
        <div>
          <p className="font-display text-4xl font-bold leading-tight md:text-5xl">Your seat is one tap away.</p>
          <p className="mt-4 max-w-xs text-white/80">Concerts, conferences, matches and plays. Book for friends, cancel until the doors open.</p>
        </div>
      </div>
      <div className="p-8 md:p-10">
        <h1 className="text-3xl font-bold">{title}</h1>
        <p className="mt-1 mb-6 text-slate">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}

function useAuthForm(action: () => Promise<void>) {
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await action();
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
      setBusy(false);
    }
  };
  return { busy, error, submit };
}

export function LoginPage() {
  const { user, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useAuthForm(() => login(email, password));
  if (user) return <Navigate to="/" replace />;

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to book tickets and manage your bookings.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" type="password" autoComplete="current-password" required className="field" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p className="mt-6 text-sm text-slate">
        New here? <Link to="/register" className="font-semibold text-ultra hover:underline">Create an account</Link>
      </p>
      <p className="mt-4 rounded-lg bg-paper p-3 text-xs text-slate">
        After running <code>npm run seed</code>: user <b>demo@example.com</b> / <b>Demo@12345</b>, admin <b>admin@example.com</b> / <b>Admin@12345</b>.
      </p>
    </AuthLayout>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, submit } = useAuthForm(() => register(name, email, password));
  if (user) return <Navigate to="/" replace />;

  return (
    <AuthLayout title="Create your account" subtitle="It takes under a minute.">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="name" className="field-label">Full name</label>
          <input id="name" autoComplete="name" required className="field" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <label htmlFor="email" className="field-label">Email</label>
          <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="password" className="field-label">Password</label>
          <input id="password" type="password" autoComplete="new-password" required minLength={8} className="field" value={password} onChange={(e) => setPassword(e.target.value)} aria-describedby="pw-hint" />
          <p id="pw-hint" className="mt-1 text-xs text-slate">At least 8 characters.</p>
        </div>
        {error && <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
      <p className="mt-6 text-sm text-slate">
        Already registered? <Link to="/login" className="font-semibold text-ultra hover:underline">Log in</Link>
      </p>
    </AuthLayout>
  );
}
