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
  authenticate: (accessToken: string) => Promise<void>;
  logout: () => void;
};

const SessionContext = createContext<Session | null>(null);
const tokenKey = "secure-vault-token";

export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    const currentToken = sessionStorage.getItem(tokenKey);
    if (currentToken) void api("/auth/logout", currentToken, {}).catch(() => undefined);
    sessionStorage.removeItem(tokenKey);
    setToken(null);
    setUser(null);
    router.push("/");
  }, [router]);

  const authenticate = useCallback(async (accessToken: string) => {
    const currentUser = await api<User>("/auth/me", accessToken);
    sessionStorage.setItem(tokenKey, accessToken);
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

  const value = useMemo(
    () => ({ ready, token, user, authenticate, logout }),
    [ready, token, user, authenticate, logout],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession must be used within SessionProvider.");
  return session;
}
