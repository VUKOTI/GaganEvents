import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { adminApi, setCsrfToken, setUnauthorizedHandler, type AdminRole, type AdminUser } from "./adminApi";

interface AuthState {
  user: AdminUser | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<AdminUser>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);
export const ME_KEY = ["admin", "me"] as const;

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();

  const me = useQuery({
    queryKey: ME_KEY,
    queryFn: async ({ signal }) => {
      try {
        const res = await adminApi.me(signal);
        setCsrfToken(res.csrfToken);
        return res.user;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) return null;
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: (count, err) => !(err instanceof ApiError && err.status < 500) && count < 2,
  });

  // Session expired or revoked mid-use: clear admin data and go to sign-in.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setCsrfToken("");
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "me" });
      if (!location.pathname.startsWith("/admin/login")) {
        navigate(`/admin/login?expired=1&next=${encodeURIComponent(location.pathname + location.search)}`, { replace: true });
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient, navigate, location.pathname, location.search]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await adminApi.login({ email, password });
      setCsrfToken(res.csrfToken);
      queryClient.setQueryData(ME_KEY, res.user);
      return res.user;
    },
    [queryClient],
  );

  const signOut = useCallback(async () => {
    try {
      await adminApi.logout();
    } finally {
      setCsrfToken("");
      queryClient.setQueryData(ME_KEY, null);
      queryClient.removeQueries({ queryKey: ["admin"], predicate: (q) => q.queryKey[1] !== "me" });
      navigate("/admin/login", { replace: true });
    }
  }, [queryClient, navigate]);

  const value = useMemo<AuthState>(
    () => ({ user: me.data ?? null, isLoading: me.isPending, signIn, signOut }),
    [me.data, me.isPending, signIn, signOut],
  );

  if (me.isError) {
    // The API answered with a specific problem (e.g. missing settings, database down): show it.
    const err = me.error;
    const serverProblem = err instanceof ApiError && err.status >= 500 ? err : null;
    return (
      <FullScreenMessage>
        <p className="font-semibold text-foreground">
          {serverProblem ? "The server reported a problem." : "The admin panel can't reach the server."}
        </p>
        {serverProblem ? (
          <p className="max-w-xl whitespace-pre-line text-sm text-muted-foreground">{serverProblem.message}</p>
        ) : (
          <p className="text-sm text-muted-foreground">Check that the API is running, then try again.</p>
        )}
        <button type="button" onClick={() => me.refetch()} className="mt-2 rounded-full bg-charcoal px-5 py-2 text-sm font-semibold text-cream">
          Try again
        </button>
      </FullScreenMessage>
    );
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return ctx;
}

export function FullScreenMessage({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 bg-muted/40 p-6 text-center" role="status">
      {children}
    </div>
  );
}

/** Only render children for signed-in users (optionally with one of the given roles). */
export function RequireAdmin({ children, roles }: { children: ReactNode; roles?: AdminRole[] }) {
  const { user, isLoading } = useAdminAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <FullScreenMessage>
        <Loader2 className="animate-spin text-gold-deep" size={28} aria-hidden="true" />
        <span className="sr-only">Checking your session…</span>
      </FullScreenMessage>
    );
  }
  if (!user) {
    return <Navigate to={`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="rounded-2xl border border-border bg-card p-8 text-center" role="alert">
        <p className="font-semibold text-foreground">You don't have access to this page.</p>
        <p className="mt-1 text-sm text-muted-foreground">Ask an admin if you need it.</p>
      </div>
    );
  }
  return <>{children}</>;
}
