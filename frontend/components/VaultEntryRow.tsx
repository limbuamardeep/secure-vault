"use client";

import { Icon } from "@/components/Icon";
import type { Entry } from "@/lib/types";
import { iconButton } from "@/lib/ui";

export const rowLayout = "grid min-h-17 grid-cols-[32px_minmax(0,1fr)_minmax(130px,190px)_auto] items-center gap-3 border-b border-line px-3.5 py-2 last:border-b-0 max-md:grid-cols-[32px_minmax(0,1fr)] max-md:gap-2 max-md:px-2.5";
export const secretBox = "overflow-hidden rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-muted";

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
  onEdit,
  onDelete,
}: {
  entry: Entry;
  password?: string;
  busy: boolean;
  onReveal: () => void;
  onCopy: () => void;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className={rowLayout}>
      <span className="grid size-8 place-items-center rounded-lg bg-brand/15 font-bold text-brand">{entry.title.charAt(0).toUpperCase()}</span>
      <span className="grid min-w-0 gap-0.5">
        <strong className="truncate font-semibold">{entry.title}</strong>
        <span className="truncate text-xs text-muted">{entry.username} · {host(entry.url)}</span>
      </span>
      <span className={`${secretBox} ${password ? "py-1.5 wrap-anywhere max-md:col-span-full" : "h-8 leading-8 tracking-widest max-md:hidden"}`}>{password || "••••••••••••"}</span>
      <div className="flex items-center justify-end gap-0.5 max-md:col-span-full max-md:gap-0">
        <button type="button" className={iconButton} aria-label={password ? "Hide password" : "Reveal password"} disabled={busy} onClick={onReveal}>
          <Icon name={password ? "eyeOff" : "eye"} size={17} />
        </button>
        <button type="button" className={iconButton} aria-label={`Copy ${entry.title} password`} onClick={onCopy}>
          <Icon name="copy" size={16} />
        </button>
        <button type="button" className={iconButton} aria-label={entry.favorite ? "Remove favorite" : "Add favorite"} onClick={onToggleFavorite}>
          <span aria-hidden="true" className={entry.favorite ? "text-amber-600 dark:text-amber-400" : ""}>{entry.favorite ? "★" : "☆"}</span>
        </button>
        <button type="button" className={iconButton} aria-label={`Edit ${entry.title}`} title="Edit" onClick={onEdit}>
          <Icon name="edit" size={17} />
        </button>
        <button type="button" className={iconButton} aria-label={`Delete ${entry.title}`} title="Delete" onClick={onDelete}>
          <Icon name="trash" size={17} />
        </button>
      </div>
    </article>
  );
}
