"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/components/SessionProvider";
import { AppShell } from "@/components/AppShell";
import type { PageKey } from "@/components/AppShell";

export function SessionGate({
  page,
  children,
}: {
  page: PageKey;
  children: ReactNode;
}) {
  const { ready, token, user, logout } = useSession();
  const router = useRouter();
  const authorized = page !== "admin" || user?.role === "admin";

  useEffect(() => {
    if (ready && (!token || !user)) router.replace("/");
    else if (ready && !authorized) router.replace("/vault");
  }, [ready, token, user, authorized, router]);

  if (!ready || !token || !user || !authorized) {
    return <main className="app-loading"><span className="loading-mark">SV</span></main>;
  }

  return (
    <AppShell page={page} user={user} onLogout={logout}>
      {children}
    </AppShell>
  );
}
