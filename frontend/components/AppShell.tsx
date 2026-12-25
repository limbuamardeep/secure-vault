"use client";

import Link from "next/link";
import { ReactNode, useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import type { User } from "@/lib/types";
import { iconButton } from "@/lib/ui";

export type PageKey = "vault" | "url-checker" | "admin";

const navigation: { key: PageKey; label: string; icon: string; href: string }[] = [
  { key: "vault", label: "Vault", icon: "key", href: "/vault" },
  { key: "url-checker", label: "URL checker", icon: "scan", href: "/url-checker" },
  { key: "admin", label: "Admin", icon: "shield", href: "/admin" },
];

export function AppShell({
  page,
  user,
  onLogout,
  children,
}: {
  page: PageKey;
  user: User;
  onLogout: () => void;
  children: ReactNode;
}) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const firstName = user.first_name || user.email.split("@")[0];
  const initials = firstName.slice(0, 2).toUpperCase();

  useEffect(() => {
    setDark(localStorage.getItem("secure-vault-theme") === "dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("theme-dark", dark);
  }, [dark]);

  function toggleTheme() {
    localStorage.setItem("secure-vault-theme", dark ? "light" : "dark");
    setDark(!dark);
  }

  useEffect(() => {
    let timeout: number;
    const resetTimer = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => window.dispatchEvent(new Event("session-expired")), 15 * 60 * 1000);
    };
    const events = ["pointerdown", "keydown", "mousemove", "touchstart"];
    events.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timeout);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, []);

  return (
    <main className="flex min-h-screen">
      <aside className={`fixed inset-y-0 left-0 z-12 flex w-54 flex-col border-r border-line bg-rail px-3.5 py-4 max-md:transition-all max-md:duration-200 ${mobileNavOpen ? "" : "max-md:invisible max-md:-translate-x-full"}`}>
        <Link className="flex items-center gap-2 px-2 text-[15px] font-bold max-md:min-h-11" href="/vault" aria-label="Secure Vault home">
          <span className="grid size-6.5 place-items-center rounded-md bg-brand text-on-brand"><Icon name="shield" size={18} /></span>
          <span>Secure Vault</span>
        </Link>
        <nav className="mt-6 grid gap-1" aria-label="Main navigation">
          {navigation
            .filter((item) => item.key !== "admin" || user.role === "admin")
            .map((item) => (
            <Link
              key={item.key}
              aria-current={page === item.key ? "page" : undefined}
              className={`flex h-9 items-center gap-3 rounded-lg px-2.5 hover:bg-hover hover:text-ink max-md:h-11 ${page === item.key ? "bg-hover font-semibold text-ink [&_svg]:text-brand" : "text-muted"}`}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
            >
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="grid gap-2 rounded-lg border border-line p-3 text-xs text-muted">
            <span>Vault auto-locks after 15 minutes of inactivity.</span>
            <button type="button" className="flex h-8 items-center justify-center gap-1.5 rounded-md border border-line bg-panel font-semibold text-ink hover:bg-hover max-md:h-11" onClick={onLogout}>
              <Icon name="lock" size={15} /> Lock now
            </button>
          </div>
          <button className="mt-2 flex w-full items-center gap-2 border-t border-line px-0.5 pt-2 text-left text-xs max-md:min-h-11" type="button" onClick={onLogout} title="Sign out">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/15 font-bold text-brand">{initials}</span>
            <span className="grid min-w-0 flex-1"><strong>{firstName}</strong><span className="truncate text-muted">{user.email}</span></span>
            <Icon name="logout" size={16} />
          </button>
        </div>
      </aside>
      {mobileNavOpen && (
        <button
          className="fixed inset-0 z-10 bg-slate-900/50 md:hidden"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <section className="ml-54 min-h-screen min-w-0 flex-1 max-md:ml-0">
        <header className="sticky top-0 z-5 flex h-13 items-center gap-3 border-b border-line bg-canvas px-6 max-md:px-3.5">
          <button
            className="hidden size-11 place-items-center rounded-md max-md:grid"
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <span className="flex-1" />
          <span className="flex items-center gap-1.5 rounded-md border border-line bg-panel px-2 py-1 text-xs" title="Your vault is protected with encryption">
            <Icon name="lock" size={14} /> <span className="max-xs:sr-only">Encrypted</span>
          </span>
          <button
            className={iconButton}
            type="button"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            onClick={toggleTheme}
          >
            <Icon name={dark ? "sun" : "moon"} size={17} />
          </button>
          <span className="grid size-7 place-items-center rounded-full bg-brand/15 text-xs font-bold text-brand" aria-label={firstName}>{initials}</span>
        </header>
        <div className="mx-auto max-w-242 px-6 pt-7 pb-10 max-md:px-3.5">{children}</div>
      </section>
    </main>
  );
}
