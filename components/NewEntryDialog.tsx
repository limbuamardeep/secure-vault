"use client";

import type { FormEvent } from "react";
import { Icon } from "@/components/Icon";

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

export function NewEntryDialog({
  form,
  onFormChange,
  onClose,
  onSubmit,
}: {
  form: EntryForm;
  onFormChange: (field: keyof EntryForm, value: string) => void;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="entry-dialog" role="dialog" aria-modal="true" aria-labelledby="entry-dialog-title">
        <div className="dialog-heading">
          <div><h2 id="entry-dialog-title">New vault entry</h2><p>Your password is encrypted on the server before it is stored.</p></div>
          <button type="button" className="dialog-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <form className="entry-form" onSubmit={onSubmit}>
          <label>Name<input required maxLength={100} autoFocus value={form.title} onChange={(event) => onFormChange("title", event.target.value)} placeholder="e.g. GitHub" /></label>
          <label>URL<input required maxLength={255} value={form.url} onChange={(event) => onFormChange("url", event.target.value)} placeholder="https://example.com" /></label>
          <label>Username<input required maxLength={100} value={form.username} onChange={(event) => onFormChange("username", event.target.value)} placeholder="you@example.com" /></label>
          <label>Password<input required type="password" autoComplete="new-password" value={form.password} onChange={(event) => onFormChange("password", event.target.value)} /></label>
          <label>Category<select value={form.category} onChange={(event) => onFormChange("category", event.target.value)}>{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
          <div className="dialog-actions">
            <button type="button" className="secondary-action" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-action"><Icon name="lock" size={15} /> Save entry</button>
          </div>
        </form>
      </section>
    </div>
  );
}
