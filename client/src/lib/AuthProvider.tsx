import { ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { AuthContext, User, api, getStoredToken, storeToken } from "./auth";

type AuthResponse = { token: string; user: User };

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const [token, setToken] = useState<string | null>(getStoredToken);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const status = await api<{ enabled: boolean }>("/auth/status");
        if (cancelled) return;
        setEnabled(status.enabled);
        const stored = getStoredToken();
        if (status.enabled && stored) {
          try {
            const me = await api<{ user: User }>("/me", { token: stored });
            if (!cancelled) setUser(me.user);
          } catch {
            // Expired or invalid token.
            storeToken(null);
            if (!cancelled) setToken(null);
          }
        }
      } catch {
        // Server unreachable: behave as guest-only; the board shows its own offline banner.
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const accept = useCallback((res: AuthResponse) => {
    storeToken(res.token);
    setToken(res.token);
    setUser(res.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      accept(await api<AuthResponse>("/login", { method: "POST", body: JSON.stringify({ email, password }) }));
    },
    [accept],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      accept(await api<AuthResponse>("/register", { method: "POST", body: JSON.stringify({ name, email, password }) }));
    },
    [accept],
  );

  const logout = useCallback(() => {
    storeToken(null);
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ enabled, ready, user, token: user ? token : null, login, register, logout }),
    [enabled, ready, user, token, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
