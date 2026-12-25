"use client";

import { rowLayout, secretBox, VaultEntryRow } from "@/components/VaultEntryRow";
import type { Entry } from "@/lib/types";
import { panel, skeleton } from "@/lib/ui";

export function VaultEntryList({
  entries,
  loading,
  loadFailed,
  query,
  revealed,
  busyId,
  onReveal,
  onCopy,
  onToggleFavorite,
  onEdit,
  onDelete,
}: {
  entries: Entry[];
  loading: boolean;
  loadFailed: boolean;
  query: string;
  revealed: Record<number, string>;
  busyId: number | null;
  onReveal: (entry: Entry) => void;
  onCopy: (entry: Entry) => void;
  onToggleFavorite: (entry: Entry) => void;
  onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
}) {
  return (
    <div className={`${panel} overflow-hidden`}>
      {loading ? (
        <div role="status" aria-label="Loading your vault">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className={rowLayout}>
              <span className="size-8 animate-pulse rounded-lg bg-hover" />
              <span className="flex h-10 items-center"><span className={skeleton} /></span>
              <span className={`${secretBox} h-8 max-md:hidden`} />
              <span className="w-37 max-md:col-span-full max-md:h-11" />
            </div>
          ))}
        </div>
      ) : entries.length ? entries.map((entry) => (
        <VaultEntryRow
          key={entry.id}
          entry={entry}
          password={revealed[entry.id]}
          busy={busyId === entry.id}
          onReveal={() => onReveal(entry)}
          onCopy={() => onCopy(entry)}
          onToggleFavorite={() => onToggleFavorite(entry)}
          onEdit={() => onEdit(entry)}
          onDelete={() => onDelete(entry)}
        />
      )) : (
        <div className="px-4 py-7 text-center text-muted">
          {loadFailed ? "Could not load your vault. Reload the page to try again." : query ? "No entries match your search." : "Your vault is empty. Add your first login to get started."}
        </div>
      )}
    </div>
  );
}
