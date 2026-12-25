"use client";

import type { FormEvent } from "react";
import { Icon } from "@/components/Icon";
import { Modal } from "@/components/Modal";
import { field, fieldLabel, noticeBox, primaryButton, secondaryButton } from "@/lib/ui";

export type EntryForm = {
  title: string;
  username: string;
  password: string;
  url: string;
  category: string;
};

const categories = [
  "Email",
  "Development",
  "Entertainment",
  "Finance",
  "Security",
  "System",
  "Other",
];

export function EntryDialog({
  form,
  editing,
  busy,
  error,
  onFormChange,
  onClose,
  onSubmit,
}: {
  form: EntryForm;
  editing: boolean;
  busy: boolean;
  error?: string;
  onFormChange: (field: keyof EntryForm, value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <Modal labelledBy="entry-dialog-title" onClose={onClose}>
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <h2 id="entry-dialog-title" className="text-lg font-bold">{editing ? "Edit vault entry" : "New vault entry"}</h2>
          <p className="mt-1 text-muted">Your password is encrypted on the server before it is stored.</p>
        </div>
        <button type="button" className="grid size-8 shrink-0 place-items-center rounded-lg bg-hover text-xl max-md:size-11" onClick={onClose} aria-label="Close">×</button>
      </div>
      <form className="grid gap-3.5" onSubmit={onSubmit}>
        <label className={fieldLabel}>Name<input className={field} data-autofocus required maxLength={100} value={form.title} onChange={(event) => onFormChange("title", event.target.value)} placeholder="e.g. GitHub" /></label>
        <label className={fieldLabel}>URL<input className={field} required maxLength={255} value={form.url} onChange={(event) => onFormChange("url", event.target.value)} placeholder="https://example.com" /></label>
        <label className={fieldLabel}>Username<input className={field} required maxLength={100} value={form.username} onChange={(event) => onFormChange("username", event.target.value)} placeholder="you@example.com" /></label>
        <label className={fieldLabel}>{editing ? "New password" : "Password"}<input className={field} required={!editing} type="password" autoComplete="new-password" value={form.password} onChange={(event) => onFormChange("password", event.target.value)} placeholder={editing ? "Leave blank to keep current" : undefined} /></label>
        <label className={fieldLabel}>Category<select className={field} value={form.category} onChange={(event) => onFormChange("category", event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
        {error && <div className={noticeBox("error")} role="alert">{error}</div>}
        <div className="mt-1 flex justify-end gap-2 border-t border-line pt-3.5">
          <button type="button" className={secondaryButton} onClick={onClose}>Cancel</button>
          <button type="submit" className={primaryButton} disabled={busy}><Icon name="lock" size={15} /> {busy ? "Saving…" : editing ? "Save changes" : "Save entry"}</button>
        </div>
      </form>
    </Modal>
  );
}
