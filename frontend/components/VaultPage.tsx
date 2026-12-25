"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { useToast } from "@/components/ToastProvider";
import { Icon } from "@/components/Icon";
import { ConfirmDialog, type Confirmation } from "@/components/ConfirmDialog";
import { EntryDialog, type EntryForm } from "@/components/EntryDialog";
import { VaultEntryList } from "@/components/VaultEntryList";
import type { Entry } from "@/lib/types";
import { bareInput, inputShell, pageHeading, pageText, pageTitle, primaryButton } from "@/lib/ui";

const emptyForm: EntryForm = { title: "", username: "", password: "", url: "", category: "Other" };

export function VaultPage() {
  const { token } = useSession();
  const showToast = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [revealed, setRevealed] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [form, setForm] = useState<EntryForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Entry | null>(null);

  const signedIn = Boolean(token);
  // Keyed on signedIn, not token: a token refresh must not reload the page data.
  useEffect(() => {
    if (!token) return;
    api<Entry[]>("/vault", token)
      .then(setEntries)
      .catch((error: unknown) => {
        showToast("error", error instanceof Error ? error.message : "Could not load your vault.");
        setLoadFailed(true);
      })
      .finally(() => setLoading(false));
  }, [signedIn]);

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
      showToast("error", error instanceof Error ? error.message : "Could not reveal password.");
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
      showToast("success", "Password copied to clipboard.");
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Could not copy password.");
    }
  }

  async function toggleFavorite(entry: Entry) {
    try {
      const updated = await api<Entry>(`/vault/${entry.id}`, token, { favorite: !entry.favorite });
      setEntries((current) => current.map((item) => item.id === entry.id ? updated : item));
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Could not update favorite.");
    }
  }

  function askToConfirm(title: string, message: string, action: string) {
    return new Promise<boolean>((resolve) => setConfirmation({
      title,
      message,
      action,
      resolve: (confirmed) => { setConfirmation(null); resolve(confirmed); },
    }));
  }

  async function deleteEntry(entry: Entry) {
    if (!await askToConfirm(`Delete ${entry.title}?`, "It will be removed from your vault. This cannot be undone.", "Delete")) return;
    try {
      await api(`/vault/${entry.id}`, token, undefined, "DELETE");
      setEntries((current) => current.filter((item) => item.id !== entry.id));
      showToast("success", `${entry.title} removed from your vault.`);
    } catch (error) {
      showToast("error", error instanceof Error ? error.message : "Could not delete entry.");
    }
  }

  function openEdit(entry: Entry) {
    setFormError("");
    setEditing(entry);
    setForm({ title: entry.title, username: entry.username, password: "", url: entry.url, category: entry.category });
    setShowForm(true);
  }

  function closeForm() {
    setFormError("");
    setShowForm(false);
    // An unsaved new entry stays as a draft; an abandoned edit does not.
    if (editing) {
      setEditing(null);
      setForm(emptyForm);
    }
  }

  async function saveEntry(event: FormEvent<HTMLFormElement>, confirm = false) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const saved = await api<Entry>(editing ? `/vault/${editing.id}` : "/vault", token, { ...form, ...(confirm ? { confirm: true } : {}) });
      if (editing) {
        setEntries((current) => current.map((item) => item.id === saved.id ? saved : item));
        // The password may have changed, so drop the revealed copy.
        setRevealed(({ [saved.id]: _, ...rest }) => rest);
      } else {
        setEntries((current) => [saved, ...current]);
      }
      showToast("success", editing ? `${saved.title} was updated.` : `${saved.title} was added to your vault.`);
      setForm(emptyForm);
      setEditing(null);
      setShowForm(false);
    } catch (error) {
      const issue = error as ApiError;
      if (issue.status === 422 && issue.level === "warn" && !confirm) {
        if (await askToConfirm("Save this site anyway?", `${issue.message}.`, "Save anyway")) {
          await saveEntry(event, true);
        }
        return;
      }
      setFormError(issue.message || "Could not save this login.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section>
      <div className={pageHeading}>
        <div>
          <h1 className={pageTitle}>Vault</h1>
          <p className={pageText}>Login passwords are encrypted on the server before storage.</p>
        </div>
        <button className={primaryButton} type="button" onClick={() => { setFormError(""); setShowForm(true); }}>
          <Icon name="plus" size={17} /> New entry
        </button>
      </div>
      <div className={`${inputShell} mb-3.5 h-10 max-md:h-11`}>
        <Icon name="search" size={17} />
        <input
          className={bareInput}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search vault"
          placeholder="Search by name, URL or username"
        />
        {!loading && !loadFailed && <span className="shrink-0 text-xs font-semibold">{visibleEntries.length} / {entries.length}</span>}
      </div>
      <VaultEntryList
        entries={visibleEntries}
        loading={loading}
        loadFailed={loadFailed}
        query={query}
        revealed={revealed}
        busyId={busyId}
        onReveal={reveal}
        onCopy={copyPassword}
        onToggleFavorite={toggleFavorite}
        onEdit={openEdit}
        onDelete={deleteEntry}
      />
      {showForm && (
        <EntryDialog
          editing={editing !== null}
          busy={saving}
          form={form}
          error={formError}
          onFormChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))}
          onClose={closeForm}
          onSubmit={(event) => saveEntry(event)}
        />
      )}
      {confirmation && <ConfirmDialog {...confirmation} />}
    </section>
  );
}
