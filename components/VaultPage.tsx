"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Icon } from "@/components/Icon";
import type { Entry, Notice } from "@/lib/types";

const categories = [
  "Email",
  "Development",
  "Entertainment",
  "Finance",
  "Security",
  "System",
  "Other",
];

function host(url: string) {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function VaultPage() {
  const { token, logout } = useSession();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState({
    title: "",
    username: "",
    password: "",
    url: "",
    category: "Other",
  });

  useEffect(() => {
    if (!token) return;
    api<Entry[]>("/vault", token)
      .then(setEntries)
      .catch((error: unknown) => {
        setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not load your vault." });
        if ((error as ApiError).status === 401) logout();
      })
      .finally(() => setLoading(false));
  }, [token, logout]);

  const visibleEntries = useMemo(() => {
    const search = query.trim().toLowerCase();
    return entries.filter((entry) =>
      `${entry.title} ${entry.username} ${entry.url}`.toLowerCase().includes(search),
    );
  }, [entries, query]);

  async function reveal(entry: Entry) {
    setBusyId(entry.id);
    try {
      if (revealed[entry.id]) {
        setRevealed((current) => {
          const next = { ...current };
          delete next[entry.id];
          return next;
        });
      } else {
        const result = await api<{ password: string }>(`/vault/${entry.id}/reveal`, token, {});
        setRevealed((current) => ({ ...current, [entry.id]: result.password }));
      }
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not reveal password." });
    } finally {
      setBusyId(null);
    }
  }

  async function copyPassword(entry: Entry) {
    try {
      const result = revealed[entry.id]
        ? { password: revealed[entry.id] }
        : await api<{ password: string }>(`/vault/${entry.id}/reveal`, token, {});
      await navigator.clipboard.writeText(result.password);
      setNotice({ kind: "success", message: "Password copied to clipboard." });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not copy password." });
    }
  }

  async function toggleFavorite(entry: Entry) {
    try {
      const updated = await api<Entry>(`/vault/${entry.id}`, token, { favorite: !entry.favorite });
      setEntries((current) => current.map((item) => item.id === entry.id ? updated : item));
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not update favorite." });
    }
  }

  async function deleteEntry(entry: Entry) {
    if (!window.confirm(`Delete ${entry.title} from your vault? This cannot be undone.`)) return;
    try {
      await api(`/vault/${entry.id}`, token, undefined, "DELETE");
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      setNotice({ kind: "success", message: `${entry.title} removed from your vault.` });
    } catch (error) {
      setNotice({ kind: "error", message: error instanceof Error ? error.message : "Could not delete entry." });
    }
  }

  async function createEntry(event: FormEvent<HTMLFormElement>, confirm = false) {
    event.preventDefault();
    try {
      const created = await api<Entry>("/vault", token, { ...form, ...(confirm ? { confirm: true } : {}) });
      setEntries((current) => [created, ...current]);
      setForm({ title: "", username: "", password: "", url: "", category: "Other" });
      setShowForm(false);
      setNotice({ kind: "success", message: `${created.title} was added to your vault.` });
    } catch (error) {
      const issue = error as ApiError;
      if (issue.status === 422 && issue.level === "warn" && !confirm) {
        if (window.confirm(`${issue.message}\n\nSave this suspicious site anyway?`)) {
          await createEntry(event, true);
        }
        return;
      }
      setNotice({ kind: "error", message: issue.message || "Could not save this login." });
    }
  }

  return (
    <section className="page-view vault-view">
      <div className="page-heading">
        <div>
          <h1>Vault</h1>
          <p>Every login, encrypted on this device before it reaches the server.</p>
        </div>
        <button className="primary-action" type="button" onClick={() => setShowForm(true)}>
          <Icon name="plus" size={17} /> New entry
        </button>
      </div>
      <div className="vault-search">
        <Icon name="search" size={17} />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search vault"
          placeholder="Search by name, URL or username"
        />
        <span>{visibleEntries.length} / {entries.length}</span>
      </div>
      <div className="credential-list">
        {loading ? (
          <div className="table-message">Loading your vault…</div>
        ) : visibleEntries.length ? visibleEntries.map((entry) => (
          <article className="credential-row" key={entry.id}>
            <span className="credential-monogram">{entry.title.charAt(0).toUpperCase()}</span>
            <span className="credential-summary">
              <strong>{entry.title}</strong>
              <span>{entry.username} · {host(entry.url)}</span>
            </span>
            <span className="credential-secret">
              {revealed[entry.id] || "••••••••••••"}
            </span>
            <div className="credential-actions">
              <button type="button" aria-label={revealed[entry.id] ? "Hide password" : "Reveal password"} disabled={busyId === entry.id} onClick={() => reveal(entry)}>
                <Icon name={revealed[entry.id] ? "eyeOff" : "eye"} size={17} />
              </button>
              <button type="button" aria-label={`Copy ${entry.title} password`} onClick={() => copyPassword(entry)}>
                <Icon name="copy" size={16} />
              </button>
              <button type="button" aria-label={entry.favorite ? "Remove favorite" : "Add favorite"} onClick={() => toggleFavorite(entry)} className={entry.favorite ? "is-favorite" : ""}>
                <span aria-hidden="true">{entry.favorite ? "★" : "☆"}</span>
              </button>
              <button type="button" aria-label={`More actions for ${entry.title}`} onClick={() => deleteEntry(entry)}>
                <Icon name="more" size={17} />
              </button>
            </div>
          </article>
        )) : (
          <div className="table-message">
            {query ? "No entries match your search." : "Your vault is empty. Add your first login to get started."}
          </div>
        )}
      </div>
      {notice && (
        <div className={`inline-notice notice-${notice.kind}`} role="status">
          <span>{notice.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button>
        </div>
      )}
      {showForm && (
        <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}>
          <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title">
            <div className="dialog-heading">
              <div><h2 id="entry-dialog-title">New vault entry</h2><p>Your password is encrypted before it is saved.</p></div>
              <button type="button" className="dialog-close" onClick={() => setShowForm(false)} aria-label="Close">×</button>
            </div>
            <form className="entry-form" onSubmit={(event) => createEntry(event)}>
              <label>Name<input required maxLength={100} autoFocus value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="e.g. GitHub" /></label>
              <label>URL<input required maxLength={255} value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="https://example.com" /></label>
              <label>Username<input required maxLength={100} value={form.username} onChange={(event) => setForm({ ...form, username: event.target.value })} placeholder="you@example.com" /></label>
              <label>Password<input required type="password" autoComplete="new-password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} /></label>
              <label>Category<select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <div className="dialog-actions">
                <button type="button" className="secondary-action" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="primary-action"><Icon name="lock" size={15} /> Save entry</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
