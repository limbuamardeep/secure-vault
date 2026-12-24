"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/SessionProvider";
import { api } from "@/lib/api";
import type { Notice } from "@/lib/types";

type AuthMode = "login" | "signup" | "recover";

export default function Home() {
  const router = useRouter();
  const { ready, token, authenticate } = useSession();
  const [mode, setMode] = useState<AuthMode>("login");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [recoveryKey, setRecoveryKey] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    recovery_key: "",
    new_password: "",
  });

  useEffect(() => {
    if (ready && token) router.replace("/vault");
  }, [ready, token, router]);

  function update(field: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "recover") {
        await api("/auth/recover", undefined, {
          email: form.email,
          recovery_key: form.recovery_key,
          new_password: form.new_password,
        });
        setMode("login");
        setNotice({ kind: "success", message: "Password reset. You can sign in now." });
      } else if (mode === "signup") {
        const response = await api<{ recovery_key: string }>("/auth/signup", undefined, {
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          password: form.password,
        });
        setRecoveryKey(response.recovery_key);
        setNotice({ kind: "success", message: "Save this recovery key before continuing." });
      } else {
        const response = await api<{ access_token: string }>("/auth/login", undefined, {
          email: form.email,
          password: form.password,
        });
        await authenticate(response.access_token);
      }
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Something went wrong." });
    } finally {
      setBusy(false);
    }
  }

  async function copyRecoveryKey() {
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setNotice({ kind: "success", message: "Recovery key copied to clipboard." });
    } catch {
      setNotice({ kind: "info", message: "Select and copy your recovery key manually." });
    }
  }

  if (!ready || token) {
    return <main className="app-loading"><span className="loading-mark">SV</span></main>;
  }

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />
      <header className="auth-topbar">
        <div className="brand"><span className="brand-mark"><Icon name="shield" size={18} /></span><span>Secure Vault</span></div>
        <span className="topbar-secure"><Icon name="shield" size={16} /> Encrypted by design</span>
      </header>
      <section className="auth-layout">
        <div className="auth-story">
          <div className="eyebrow"><span className="eyebrow-dot" /> YOUR DIGITAL LIFE, IN SAFE HANDS</div>
          <h1>One less thing<br />to worry <span>about.</span></h1>
          <p className="story-copy">A little more peace of mind, every time you sign in. Keep your passwords organized, private, and always within reach.</p>
          <div className="trust-card">
            <div className="trust-icon"><Icon name="shield" size={20} /></div>
            <div><strong>Private by nature</strong><span>Passwords in your vault are encrypted on the server before they're stored.</span></div>
            <Icon name="check" size={18} />
          </div>
          <div className="auth-orbit orbit-one" /><div className="auth-orbit orbit-two" />
        </div>
        <div className="auth-card-wrap">
          <div className="auth-card">
            {recoveryKey ? (
              <div className="recovery-panel">
                <div className="recovery-icon"><Icon name="key" size={22} /></div>
                <div className="card-kicker">ONE-TIME SETUP</div>
                <h2>Keep your recovery key safe.</h2>
                <p>This is the only way to reset your master password. We cannot recover it for you.</p>
                <div className="recovery-key">{recoveryKey}</div>
                <button className="button button-secondary full-button" type="button" onClick={copyRecoveryKey}><Icon name="copy" size={17} /> Copy recovery key</button>
                <button className="button button-primary full-button recovery-continue" type="button" onClick={() => { setRecoveryKey(""); setMode("login"); setNotice(null); }}>I have saved it <Icon name="check" size={17} /></button>
              </div>
            ) : (
              <>
                <div className="card-kicker">{mode === "signup" ? "A SAFER PLACE STARTS HERE" : mode === "recover" ? "ACCOUNT RECOVERY" : "WELCOME BACK"}</div>
                <h2>{mode === "signup" ? "Create your vault" : mode === "recover" ? "Reset your password" : "Good to see you."}</h2>
                <p className="card-subtitle">{mode === "signup" ? "Set up your personal, encrypted space." : mode === "recover" ? "Use the recovery key you saved when you signed up." : "Sign in to pick up right where you left off."}</p>
                <div className="auth-tabs" role="tablist" aria-label="Account access">
                  <button type="button" className={mode !== "signup" ? "active" : ""} onClick={() => { setMode("login"); setNotice(null); }}>Sign in</button>
                  <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setNotice(null); }}>Create account</button>
                </div>
                {notice && <div className={`notice notice-${notice.kind}`} role="status">{notice.message}</div>}
                <form className="auth-form" onSubmit={submit}>
                  {mode === "signup" && <div className="name-fields">
                    <label>First name<input required autoComplete="given-name" value={form.first_name} onChange={(event) => update("first_name", event.target.value)} placeholder="Ada" /></label>
                    <label>Last name<input required autoComplete="family-name" value={form.last_name} onChange={(event) => update("last_name", event.target.value)} placeholder="Lovelace" /></label>
                  </div>}
                  <label>Email address<input required type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@example.com" /></label>
                  {mode === "recover" ? <>
                    <label>Recovery key<input required value={form.recovery_key} onChange={(event) => update("recovery_key", event.target.value)} placeholder="Paste your recovery key" /></label>
                    <label>New master password<input required minLength={8} type="password" autoComplete="new-password" value={form.new_password} onChange={(event) => update("new_password", event.target.value)} placeholder="At least 8 characters" /></label>
                  </> : <label>Master password<span className="input-wrap"><input required minLength={mode === "signup" ? 8 : undefined} type={passwordVisible ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(event) => update("password", event.target.value)} placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"} /><button className="input-action" type="button" onClick={() => setPasswordVisible(!passwordVisible)} aria-label={passwordVisible ? "Hide password" : "Show password"}><Icon name={passwordVisible ? "eyeOff" : "eye"} size={17} /></button></span></label>}
                  {mode === "login" && <button className="forgot-link" type="button" onClick={() => { setMode("recover"); setNotice(null); }}>Forgot your password?</button>}
                  <button className="button button-primary full-button submit-button" disabled={busy} type="submit">{busy ? <span className="spinner" /> : mode === "signup" ? "Create my vault" : mode === "recover" ? "Reset password" : "Unlock my vault"}{!busy && <Icon name="check" size={17} />}</button>
                </form>
                <div className="auth-footnote"><Icon name="lock" size={14} /> Your master password is never stored in plain text.</div>
                {mode === "recover" && <button className="back-link" type="button" onClick={() => { setMode("login"); setNotice(null); }}>Back to sign in</button>}
              </>
            )}
          </div>
          <div className="auth-below"><span>Thoughtful security, without the hassle.</span><span>© 2026 Secure Vault</span></div>
        </div>
      </section>
    </main>
  );
}
