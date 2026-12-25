"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Icon } from "@/components/Icon";
import { NOT_SCANNED, type Notice } from "@/lib/types";
import { bareInput, inputShell, pageHeading, pageText, pageTitle, panel, primaryButton, verdictBadge } from "@/lib/ui";

const emptyBox = "mt-5 flex min-h-40 flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed border-line p-5 text-center";

const resultIcon = {
  allow: "bg-teal-50 text-teal-700",
  warn: "bg-amber-50 text-amber-700",
  block: "bg-red-50 text-red-600",
  unknown: "bg-hover text-muted",
};

type CheckResult = {
  url: string;
  level: "allow" | "warn" | "block";
  phishing: boolean;
  probability: number;
  reason: string;
};

const verdicts = {
  allow: { label: "Safe", icon: "check", title: "No threat detected", detail: "The scan did not find suspicious signals for this URL." },
  warn: { label: "Suspicious", icon: "alert", title: "Use caution with this link", detail: "This URL resembles known phishing links. Check the address carefully before signing in." },
  block: { label: "Phishing", icon: "alert", title: "This link was flagged as phishing", detail: "This URL closely matches known phishing links. Do not enter your password there." },
  unknown: { label: "Not scanned", icon: "alert", title: "This link could not be scanned", detail: "The phishing scanner is unavailable right now, so we cannot say whether this link is safe." },
};

const examples = [
  "github.com/login",
  "bit-ly-redirect.xyz/a8f2",
  "paypa1-secure-login.top/verify",
];

export function UrlCheckerPage() {
  const { token } = useSession();
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<CheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  const level = result?.reason === NOT_SCANNED ? "unknown" : result?.level ?? "unknown";
  const verdict = verdicts[level];

  async function checkUrl(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    setResult(null);
    try {
      const response = await api<CheckResult>("/vault/check-url", token, { url });
      setResult(response);
    } catch (error) {
      setNotice({
        kind: "error",
        message: error instanceof Error ? error.message : "Could not check this URL.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      <div className={pageHeading}>
        <div>
          <h1 className={pageTitle}>URL checker</h1>
          <p className={pageText}>Paste a link before you sign in. We check it against known phishing patterns.</p>
        </div>
      </div>
      <section className={`${panel} p-4`}>
        <form onSubmit={checkUrl}>
          <label className="mb-2.5 block font-semibold" htmlFor="url-to-check">Link to check</label>
          <div className="flex gap-2 max-xs:flex-wrap max-xs:justify-end">
            <span className={`${inputShell} h-10 flex-1 max-md:h-11 max-xs:basis-full`}>
              <Icon name="link" size={16} />
              <input
                className={`${bareInput} font-mono`}
                id="url-to-check"
                type="text"
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://"
              />
            </span>
            <button className={primaryButton} type="submit" disabled={busy}>
              <Icon name="scan" size={16} /> {busy ? "Checking…" : "Check URL"}
            </button>
          </div>
          <p className="my-2.5 text-xs text-muted">Links are checked without being opened.</p>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
            <span>Try:</span>
            {examples.map((example) => (
              <button className="rounded-md border border-line bg-canvas px-2 py-1 font-mono hover:border-brand hover:text-ink max-md:min-h-11" key={example} type="button" onClick={() => setUrl(`https://${example}`)}>
                {example}
              </button>
            ))}
          </div>
        </form>
      </section>
      {notice ? (
        <div className={`${emptyBox} text-red-700 dark:text-red-400`} role="alert">
          <Icon name="shield" size={22} />
          <strong>Unable to check this link</strong>
          <span>{notice.message}</span>
        </div>
      ) : result ? (
        <section className={`${panel} mt-5 flex items-start gap-3.5 p-4`} role="status">
          <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${resultIcon[level]}`}><Icon name={verdict.icon} size={22} /></span>
          <div className="min-w-0 flex-1">
            <span className={verdictBadge(level)}>
              {verdict.label}
            </span>
            <h2 className="mt-2 mb-1 text-base font-bold">{verdict.title}</h2>
            <p className="mb-2.5 text-muted">{result.reason === "trusted domain" ? "This domain is on our trusted list." : verdict.detail}</p>
            <code className="text-xs wrap-anywhere text-muted">{result.url}</code>
          </div>
          {level !== "unknown" && <div className="grid text-center"><strong className="text-xl">{Math.round(result.probability * 100)}</strong><span className="text-xs text-muted">risk score</span></div>}
        </section>
      ) : (
        <div className={`${emptyBox} text-muted`}>
          <span className="grid size-8 place-items-center rounded-lg bg-hover"><Icon name="scan" size={21} /></span>
          <strong className="text-ink">No link checked yet</strong>
          <span className="max-w-xs">Results show a verdict — safe, suspicious or phishing — and a risk score.</span>
        </div>
      )}
    </section>
  );
}
