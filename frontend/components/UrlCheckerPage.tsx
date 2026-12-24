"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Icon } from "@/components/Icon";
import type { Notice } from "@/lib/types";

type CheckResult = {
  url: string;
  level: "allow" | "warn" | "block";
  phishing: boolean;
  probability: number;
  reason: string;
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
    <section className="page-view checker-view">
      <div className="page-heading">
        <div>
          <h1>URL checker</h1>
          <p>Paste a link before you sign in. We check it against phishing patterns and threat feeds.</p>
        </div>
      </div>
      <section className="checker-card">
        <form onSubmit={checkUrl}>
          <label htmlFor="url-to-check">Link to check</label>
          <div className="checker-input-row">
            <span className="url-input-wrap">
              <Icon name="link" size={16} />
              <input
                id="url-to-check"
                type="text"
                required
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://"
              />
            </span>
            <button className="primary-action" type="submit" disabled={busy}>
              <Icon name="scan" size={16} /> {busy ? "Checking…" : "Check URL"}
            </button>
          </div>
          <p className="checker-hint">Links are checked without being opened.</p>
          <div className="example-links">
            <span>Try:</span>
            {examples.map((example) => (
              <button key={example} type="button" onClick={() => setUrl(`https://${example}`)}>
                {example}
              </button>
            ))}
          </div>
        </form>
      </section>
      {notice ? (
        <div className="checker-empty checker-error" role="alert">
          <Icon name="shield" size={22} />
          <strong>Unable to check this link</strong>
          <span>{notice.message}</span>
        </div>
      ) : result ? (
        <section className={`checker-result result-${result.level}`}>
          <span className="result-icon"><Icon name={result.level === "allow" ? "check" : "shield"} size={22} /></span>
          <div className="result-copy">
            <span className={`verdict-badge verdict-${result.level}`}>
              {result.level === "allow" ? "Safe" : result.level === "warn" ? "Suspicious" : "Phishing"}
            </span>
            <h2>{result.level === "allow" ? "No threat detected" : result.level === "warn" ? "Use caution with this link" : "This link was flagged as phishing"}</h2>
            <p>{result.reason || "The scan did not find suspicious signals for this URL."}</p>
            <code>{result.url}</code>
          </div>
          <div className="result-score"><strong>{Math.round(result.probability * 100)}</strong><span>risk score</span></div>
        </section>
      ) : (
        <div className="checker-empty">
          <span className="checker-empty-icon"><Icon name="scan" size={21} /></span>
          <strong>No link checked yet</strong>
          <span>Results show a verdict — safe, suspicious or phishing — plus the exact signals behind it.</span>
        </div>
      )}
    </section>
  );
}
