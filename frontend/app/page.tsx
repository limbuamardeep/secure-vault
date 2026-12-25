"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icon";
import { useSession } from "@/components/SessionProvider";
import { useToast } from "@/components/ToastProvider";
import { api } from "@/lib/api";
import type { Notice } from "@/lib/types";
import { field, fieldLabel, noticeBox, primaryButton, secondaryButton } from "@/lib/ui";

const heading = "mt-2 mb-1 font-display text-2xl font-bold tracking-tight";
const kicker = "text-xs font-bold tracking-widest text-muted";
const textLink = "text-xs font-semibold text-brand hover:underline max-md:min-h-11";
const orbit = "pointer-events-none absolute -z-1 rounded-full border border-line max-md:hidden";
const authTab = (active: boolean) => `h-9 rounded-md text-xs font-semibold max-md:h-11 ${active ? "bg-panel text-ink shadow-sm" : "text-muted"}`;

type AuthMode = "login" | "signup" | "recover";

export default function Home() {
  const router = useRouter();
  const { ready, token, expired, authenticate } = useSession();
  const showToast = useToast();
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
    document.documentElement.classList.toggle("theme-dark", localStorage.getItem("secure-vault-theme") === "dark");
  }, []);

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
        setForm((current) => ({ ...current, password: "", recovery_key: "", new_password: "" }));
        setPasswordVisible(false);
        setMode("login");
        showToast("success", "Password reset. You can sign in now.");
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
      showToast("success", "Recovery key copied to clipboard.");
    } catch {
      showToast("error", "Could not copy. Select and copy your recovery key manually.");
    }
  }

  if (!ready || token) {
    return <main className="grid min-h-screen place-items-center"><span className="grid size-9 place-items-center rounded-lg bg-brand font-bold text-on-brand">SV</span></main>;
  }

  return (
    <main className="relative isolate min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute top-32 -left-64 -z-1 size-142 rounded-full bg-brand/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-60 -bottom-64 -z-1 size-155 rounded-full bg-brand/10 blur-3xl" />
      <header className="mx-auto flex h-22 max-w-326 items-center justify-between px-8 max-md:h-17 max-md:px-5">
        <div className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight"><span className="grid size-8 place-items-center rounded-lg bg-brand text-on-brand"><Icon name="shield" size={18} /></span><span>Secure Vault</span></div>
        <span className="flex items-center gap-2 font-semibold text-muted [&_svg]:text-brand"><Icon name="shield" size={16} /> <span className="max-xs:sr-only">Encrypted by design</span></span>
      </header>
      <section className="mx-auto grid min-h-[calc(100vh-5.5rem)] max-w-290 grid-cols-[1fr_448px] items-center gap-20 px-8 pt-7 pb-16 max-lg:grid-cols-[1fr_410px] max-lg:gap-6 max-md:flex max-md:min-h-[calc(100vh-4.25rem)] max-md:max-w-lg max-md:flex-col max-md:items-stretch max-md:justify-center max-md:gap-5 max-md:px-4 max-md:pt-4">
        <div className="relative">
          <div className="flex items-center gap-2.5 text-xs font-bold tracking-widest text-muted"><span className="size-2 rounded-full bg-brand ring-4 ring-brand/15" /> YOUR DIGITAL LIFE, IN SAFE HANDS</div>
          <h1 className="mt-6 mb-4 font-display text-[clamp(38px,5.4vw,68px)] leading-[1.08] font-bold tracking-[-0.06em] max-md:mt-3.5 max-md:mb-2">One less thing<br />to worry <span className="text-brand">about.</span></h1>
          <p className="max-w-105 text-base leading-relaxed text-muted max-md:text-sm">A little more peace of mind, every time you sign in. Keep your passwords organized, private, and always within reach.</p>
          <div className="mt-10 flex max-w-102 items-center gap-3.5 rounded-2xl border border-line bg-panel/70 p-4 shadow-lg shadow-ink/5 max-md:hidden [&>svg]:shrink-0 [&>svg]:text-brand">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand"><Icon name="shield" size={20} /></div>
            <div className="grid gap-1"><strong>Private by nature</strong><span className="text-xs text-muted">Passwords in your vault are encrypted on the server before they're stored.</span></div>
            <Icon name="check" size={18} />
          </div>
          <div className={`${orbit} top-0 -right-24 size-98`} /><div className={`${orbit} top-15 -right-9 size-68`} />
        </div>
        <div className="w-full animate-card-in">
          <div className="rounded-3xl border border-line bg-panel p-9 shadow-2xl shadow-ink/10 max-md:p-6 max-xs:px-5">
            {recoveryKey ? (
              <div>
                <div className="mb-6 grid size-11 place-items-center rounded-xl bg-brand/15 text-brand"><Icon name="key" size={22} /></div>
                <div className={kicker}>ONE-TIME SETUP</div>
                <h2 className={heading}>Keep your recovery key safe.</h2>
                <p className="leading-relaxed text-muted">This is the only way to reset your master password. We cannot recover it for you.</p>
                <div className="my-4 rounded-lg border border-dashed border-brand/50 bg-canvas p-3 text-center font-mono break-all">{recoveryKey}</div>
                {notice && <div className={`${noticeBox(notice.kind)} my-3.5`} role="status">{notice.message}</div>}
                <button className={`${secondaryButton} w-full`} type="button" onClick={copyRecoveryKey}><Icon name="copy" size={17} /> Copy recovery key</button>
                <button className={`${primaryButton} mt-2.5 w-full`} type="button" onClick={() => { setRecoveryKey(""); setMode("login"); setNotice(null); }}>I have saved it <Icon name="check" size={17} /></button>
              </div>
            ) : (
              <>
                <div className={kicker}>{mode === "signup" ? "A SAFER PLACE STARTS HERE" : mode === "recover" ? "ACCOUNT RECOVERY" : "WELCOME BACK"}</div>
                <h2 className={heading}>{mode === "signup" ? "Create your vault" : mode === "recover" ? "Reset your password" : "Good to see you."}</h2>
                <p className="text-muted">{mode === "signup" ? "Set up your personal, encrypted space." : mode === "recover" ? "Use the recovery key you saved when you signed up." : "Sign in to pick up right where you left off."}</p>
                <div className="mt-6 mb-5 grid grid-cols-2 rounded-lg bg-hover p-1" role="tablist" aria-label="Account access">
                  <button type="button" className={authTab(mode !== "signup")} onClick={() => { setMode("login"); setNotice(null); }}>Sign in</button>
                  <button type="button" className={authTab(mode === "signup")} onClick={() => { setMode("signup"); setNotice(null); }}>Create account</button>
                </div>
                {notice && <div className={`${noticeBox(notice.kind)} my-3.5`} role="status">{notice.message}</div>}
                {expired && !notice && <div className={`${noticeBox("info")} my-3.5`} role="status">Your session ended. Sign in again to unlock your vault.</div>}
                <form className="grid gap-3.5" onSubmit={submit}>
                  {mode === "signup" && <div className="grid grid-cols-2 gap-2.5">
                    <label className={fieldLabel}>First name<input className={field} required autoComplete="given-name" value={form.first_name} onChange={(event) => update("first_name", event.target.value)} placeholder="Ada" /></label>
                    <label className={fieldLabel}>Last name<input className={field} required autoComplete="family-name" value={form.last_name} onChange={(event) => update("last_name", event.target.value)} placeholder="Lovelace" /></label>
                  </div>}
                  <label className={fieldLabel}>Email address<input className={field} required type="email" autoComplete="email" value={form.email} onChange={(event) => update("email", event.target.value)} placeholder="you@example.com" /></label>
                  {mode === "recover" ? <>
                    <label className={fieldLabel}>Recovery key<input className={field} required value={form.recovery_key} onChange={(event) => update("recovery_key", event.target.value)} placeholder="Paste your recovery key" /></label>
                    <label className={fieldLabel}>New master password<span className="relative flex items-center"><input className={`${field} pr-11`} required minLength={8} type={passwordVisible ? "text" : "password"} autoComplete="new-password" value={form.new_password} onChange={(event) => update("new_password", event.target.value)} placeholder="At least 8 characters" /><button className="absolute right-1 grid size-8 place-items-center rounded-md text-muted hover:text-ink max-md:right-0 max-md:size-11" type="button" onClick={() => setPasswordVisible(!passwordVisible)} aria-label={passwordVisible ? "Hide password" : "Show password"}><Icon name={passwordVisible ? "eyeOff" : "eye"} size={17} /></button></span></label>
                  </> : <label className={fieldLabel}>Master password<span className="relative flex items-center"><input className={`${field} pr-11`} required minLength={mode === "signup" ? 8 : undefined} type={passwordVisible ? "text" : "password"} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(event) => update("password", event.target.value)} placeholder={mode === "signup" ? "At least 8 characters" : "Enter your password"} /><button className="absolute right-1 grid size-8 place-items-center rounded-md text-muted hover:text-ink max-md:right-0 max-md:size-11" type="button" onClick={() => setPasswordVisible(!passwordVisible)} aria-label={passwordVisible ? "Hide password" : "Show password"}><Icon name={passwordVisible ? "eyeOff" : "eye"} size={17} /></button></span></label>}
                  {mode === "login" && <button className={`${textLink} justify-self-end`} type="button" onClick={() => { setMode("recover"); setNotice(null); }}>Forgot your password?</button>}
                  <button className={`${primaryButton} mt-1 h-11 w-full`} disabled={busy} type="submit">{busy ? <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : mode === "signup" ? "Create my vault" : mode === "recover" ? "Reset password" : "Unlock my vault"}{!busy && <Icon name="check" size={17} />}</button>
                </form>
                <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-muted [&_svg]:text-brand"><Icon name="lock" size={14} /> Your master password is never stored in plain text.</div>
                {mode === "recover" && <button className={`${textLink} mx-auto mt-4 block`} type="button" onClick={() => { setMode("login"); setNotice(null); }}>Back to sign in</button>}
              </>
            )}
          </div>
          <div className="mt-4 flex justify-between gap-2.5 text-xs text-muted"><span>Thoughtful security, without the hassle.</span><span>© 2026 Secure Vault</span></div>
        </div>
      </section>
    </main>
  );
}
