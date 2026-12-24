"use client";

import { Icon } from "@/components/Icon";
import type { Entry } from "@/lib/types";

function host(url: string) {
  try {
    return new URL(url.startsWith("http") ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function VaultEntryRow({
  entry,
  password,
  busy,
  onReveal,
  onCopy,
  onToggleFavorite,
  onDelete,
}: {
  entry: Entry;
  password?: string;
  busy: boolean;
  onReveal: () => void;
  onCopy: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
}) {
  return (
    <article className="credential-row">
      <span className="credential-monogram">{entry.title.charAt(0).toUpperCase()}</span>
      <span className="credential-summary">
        <strong>{entry.title}</strong>
        <span>{entry.username} · {host(entry.url)}</span>
      </span>
      <span className="credential-secret">{password || "••••••••••••"}</span>
      <div className="credential-actions">
        <button type="button" aria-label={password ? "Hide password" : "Reveal password"} disabled={busy} onClick={onReveal}>
          <Icon name={password ? "eyeOff" : "eye"} size={17} />
        </button>
        <button type="button" aria-label={`Copy ${entry.title} password`} onClick={onCopy}>
          <Icon name="copy" size={16} />
        </button>
        <button type="button" aria-label={entry.favorite ? "Remove favorite" : "Add favorite"} onClick={onToggleFavorite} className={entry.favorite ? "is-favorite" : ""}>
          <span aria-hidden="true">{entry.favorite ? "★" : "☆"}</span>
        </button>
        <button type="button" aria-label={`Delete ${entry.title}`} title="Delete" onClick={onDelete}>
          <Icon name="trash" size={17} />
        </button>
      </div>
    </article>
  );
}
