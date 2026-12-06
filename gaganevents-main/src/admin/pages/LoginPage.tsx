import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Eye, EyeOff, Loader2, Lock } from "lucide-react";
import { getErrorMessage } from "@/lib/api";
import { useAdminAuth } from "../AdminAuth";
import { inputClass } from "../helpers";

/** Only allow redirects back into the admin panel. */
function safeNext(next: string | null) {
  return next && next.startsWith("/admin") && !next.startsWith("//") && !next.startsWith("/admin/login") ? next : "/admin";
}

export default function LoginPage() {
  const { user, isLoading, signIn } = useAdminAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = safeNext(params.get("next"));

  if (!isLoading && user) return <Navigate to={next} replace />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your e-mail address and password.");
      return;
    }
    setBusy(true);
    try {
      await signIn(email.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
      setPassword("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal px-4 py-12">
      <main className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <img src="/favicon.png" alt="" width={64} height={64} className="mx-auto h-16 w-16 rounded-full" />
          <h1 className="mt-4 font-cinzel text-2xl font-bold text-gold-light">Gagan Events</h1>
          <p className="mt-1 text-sm text-cream/70">Sign in to the admin panel</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="space-y-4 rounded-2xl bg-background p-6 shadow-2xl">
          {params.get("expired") && !error && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200" role="status">
              Your session ended. Please sign in again.
            </p>
          )}
          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium">
              E-mail
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="mb-1.5 block text-sm font-medium">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`${inputClass} pr-10`}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy || isLoading}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-gold-gradient font-semibold text-charcoal transition-all hover:shadow-gold disabled:opacity-60"
          >
            {busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <p className="text-center text-xs text-muted-foreground">
            Accounts are created by an administrator. Forgot your password? Ask an admin to reset it.
          </p>
        </form>
        <p className="mt-6 text-center text-sm">
          <Link to="/" className="text-cream/70 hover:text-gold-light">
            ← Back to the website
          </Link>
        </p>
      </main>
    </div>
  );
}
