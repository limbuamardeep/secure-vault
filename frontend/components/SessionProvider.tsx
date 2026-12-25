"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

type Session = {
  ready: boolean;
  token: string | null;
  user: User | null;
  expired: boolean;
  authenticate: (accessToken: string) => Promise<void>;
  logout: () => void;
};

const SessionContext = createContext<Session | null>(null);
const tokenKey = "secure-vault-token";
const refreshedAtKey = "secure-vault-refreshed-at";
const REFRESH_AFTER = 5 * 60 * 1000; // tokens last 15 minutes, so a failed refresh has time to retry

function storeToken(token: string) {
  sessionStorage.setItem(tokenKey, token);
  sessionStorage.setItem(refreshedAtKey, String(Date.now()));
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);

  const logout = useCallback(() => {
    const currentToken = sessionStorage.getItem(tokenKey);
    sessionStorage.removeItem(tokenKey);
    if (currentToken) void api("/auth/logout", currentToken, {}).catch(() => undefined);
    setToken(null);
    setUser(null);
    setExpired(false);
    router.push("/");
  }, [router]);

  const authenticate = useCallback(async (accessToken: string) => {
    const currentUser = await api<User>("/auth/me", accessToken);
    storeToken(accessToken);
    setExpired(false);
    setToken(accessToken);
    setUser(currentUser);
    router.push("/vault");
  }, [router]);

  useEffect(() => {
    const savedToken = sessionStorage.getItem(tokenKey);
    if (!savedToken) {
      setReady(true);
      return;
    }
    api<User>("/auth/me", savedToken)
      .then((currentUser) => {
        setToken(savedToken);
        setUser(currentUser);
      })
      .catch(() => {
        sessionStorage.removeItem(tokenKey);
      })
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    const expire = (event: Event) => {
      const current = sessionStorage.getItem(tokenKey);
      // A late 401 for a token we already refreshed does not end the session.
      const rejected = (event as CustomEvent<string | null>).detail;
      if (!current || (rejected && rejected !== current)) return;
      logout();
      setExpired(true);
    };
    window.addEventListener("session-expired", expire);
    return () => window.removeEventListener("session-expired", expire);
  }, [logout]);

  // Keep the session alive while the app is open; AppShell ends it after 15 idle minutes.
  useEffect(() => {
    if (!token) return;
    let refreshing = false;
    const timer = window.setInterval(async () => {
      if (refreshing || Date.now() - Number(sessionStorage.getItem(refreshedAtKey)) < REFRESH_AFTER) return;
      refreshing = true;
      try {
        const { access_token } = await api<{ access_token: string }>("/auth/refresh", token, {});
        if (sessionStorage.getItem(tokenKey) === token) {
          storeToken(access_token);
          setToken(access_token);
        } else {
          // Locked while refreshing: drop the new session too.
          void api("/auth/logout", access_token, {}).catch(() => undefined);
        }
      } catch {
        // A 401 signs the user out through "session-expired"; other failures retry on the next tick.
      } finally {
        refreshing = false;
      }
    }, 30 * 1000);
    return () => window.clearInterval(timer);
  }, [token]);

  const value = useMemo(
    () => ({ ready, token, user, expired, authenticate, logout }),
    [ready, token, user, expired, authenticate, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used within SessionProvider.");
  return session;
}
