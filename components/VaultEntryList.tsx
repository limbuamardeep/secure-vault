"use client";

import { VaultEntryRow } from "@/components/VaultEntryRow";
import type { Entry } from "@/lib/types";

export function VaultEntryList({
  entries,
  loading,
  query,
  revealed,
  busyId,
  onReveal,
  onCopy,
  onToggleFavorite,
  onDelete,
}: {
  entries: Entry[];
  loading: boolean;
  query: string;
  revealed: Record<number, string>;
  busyId: number | null;
  onReveal: (entry: Entry) => void;
  onCopy: (entry: Entry) => void;
  onToggleFavorite: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
}) {
  return (
    <div className="credential-list">
      {loading ? (
        <div className="table-message">Loading your vault…</div>
      ) : entries.length ? entries.map((entry) => (
        <VaultEntryRow
          key={entry.id}
          entry={entry}
          password={revealed[entry.id]}
          busy={busyId === entry.id}
          onReveal={() => onReveal(entry)}
          onCopy={() => onCopy(entry)}
          onToggleFavorite={() => onToggleFavorite(entry)}
          onDelete={() => onDelete(entry)}
        />
      )) : (
        <div className="table-message">
          {query ? "No entries match your search." : "Your vault is empty. Add your first login to get started."}
        </div>
      )}
    </div>
  );
}
