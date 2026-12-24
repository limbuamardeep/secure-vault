"use client";

import Link from "next/link";
import { ReactNode, useEffect, useState } from "react";
import { Icon } from "@/components/Icon";
import type { User } from "@/lib/types";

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
    localStorage.setItem("secure-vault-theme", dark ? "dark" : "light");
  }, [dark]);

  useEffect(() => {
    let timeout: number;
    const resetTimer = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(onLogout, 15 * 60 * 1000);
    };
    const events = ["pointerdown", "keydown", "mousemove", "touchstart"];
    events.forEach((event) => window.addEventListener(event, resetTimer, { passive: true }));
    resetTimer();
    return () => {
      window.clearTimeout(timeout);
      events.forEach((event) => window.removeEventListener(event, resetTimer));
    };
  }, [onLogout]);

  return (
    <main className="workspace">
      <aside className={`side-rail ${mobileNavOpen ? "side-rail-open" : ""}`}>
        <Link className="workspace-brand" href="/vault" aria-label="Secure Vault home">
          <span className="brand-symbol"><Icon name="shield" size={18} /></span>
          <span>Secure Vault</span>
        </Link>
        <nav className="workspace-nav" aria-label="Main navigation">
          {navigation
            .filter((item) => item.key !== "admin" || user.role === "admin")
            .map((item) => (
            <Link
              key={item.key}
              className={`workspace-nav-link ${page === item.key ? "is-current" : ""}`}
              href={item.href}
              onClick={() => setMobileNavOpen(false)}
            >
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        <div className="rail-bottom">
          <div className="idle-note">
            <span>Vault auto-locks after 15 minutes of inactivity.</span>
            <button type="button" className="lock-now" onClick={onLogout}>
              <Icon name="lock" size={15} /> Lock now
            </button>
          </div>
          <button className="rail-profile" type="button" onClick={onLogout} title="Sign out">
            <span className="rail-avatar">{initials}</span>
            <span className="rail-profile-copy"><strong>{firstName}</strong><span>{user.email}</span></span>
            <Icon name="logout" size={16} />
          </button>
        </div>
      </aside>
      {mobileNavOpen && (
        <button
          className="rail-scrim"
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <section className="workspace-main">
        <header className="workspace-topbar">
          <button
            className="mobile-nav-toggle"
            type="button"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <span className="topbar-spacer" />
          <span className="encryption-badge" title="Your vault is protected with encryption">
            <Icon name="flask" size={14} /> With data
          </span>
          <button
            className="theme-toggle"
            type="button"
            aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
            onClick={() => setDark((value) => !value)}
          >
            <Icon name={dark ? "sun" : "moon"} size={17} />
          </button>
          <span className="topbar-avatar" aria-label={firstName}>{initials}</span>
        </header>
        <div className="workspace-content">{children}</div>
      </section>
    </main>
  );
}
