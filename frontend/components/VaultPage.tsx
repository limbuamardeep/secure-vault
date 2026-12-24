"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { Icon } from "@/components/Icon";
import { NewEntryDialog, type EntryForm } from "@/components/NewEntryDialog";
import { VaultEntryList } from "@/components/VaultEntryList";
import type { Entry, Notice } from "@/lib/types";

export function VaultPage() {
  const { token, logout } = useSession();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [form, setForm] = useState<EntryForm>({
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
          <p>Login passwords are encrypted on the server before storage.</p>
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
      <VaultEntryList
        entries={visibleEntries}
        loading={loading}
        query={query}
        revealed={revealed}
        busyId={busyId}
        onReveal={reveal}
        onCopy={copyPassword}
        onToggleFavorite={toggleFavorite}
        onDelete={deleteEntry}
      />
      {notice && (
        <div className={`inline-notice notice-${notice.kind}`} role="status">
          <span>{notice.message}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setNotice(null)}>×</button>
        </div>
      )}
      {showForm && (
        <NewEntryDialog
          form={form}
          onFormChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))}
          onClose={() => setShowForm(false)}
          onSubmit={(event) => createEntry(event)}
        />
      )}
    </section>
  );
}
