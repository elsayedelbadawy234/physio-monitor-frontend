import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { SessionUser } from "../types";
import { ApiError, auth, clearToken, readToken, saveToken } from "../api/client";
import type { ApiUser } from "../api/client";

interface AuthContextValue {
  user: SessionUser | null;
  /** True while a stored token is being checked against the API on first load. */
  loading: boolean;
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function toSessionUser(user: ApiUser): SessionUser {
  return { id: user.id, name: user.full_name, email: user.email, role: user.role };
}

/**
 * Accounts live in the backend, not in this browser. The token is the only
 * thing stored here, and it is checked against `GET /auth/me` on load so a
 * revoked or expired session lands back on the login page.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState<boolean>(() => !!readToken());

  useEffect(() => {
    let cancelled = false;
    if (!readToken()) {
      setLoading(false);
      return () => {
        cancelled = true;
      };
    }
    auth
      .me()
      .then((me) => {
        if (!cancelled) setUser(toSessionUser(me));
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) clearToken();
        if (!cancelled) setUser(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string, remember: boolean) => {
    const result = await auth.login(email.trim(), password);
    saveToken(result.token, remember);
    setUser(toSessionUser(result.user));
  }, []);

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const result = await auth.register(fullName, email.trim(), password);
    saveToken(result.token, true);
    setUser(toSessionUser(result.user));
  }, []);

  const signOut = useCallback(() => {
    clearToken();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(() => ({ user, loading, signIn, signUp, signOut }), [user, loading, signIn, signUp, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
