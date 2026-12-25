"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import { useToast } from "@/components/ToastProvider";
import { NOT_SCANNED, type AdminUser, type ScanLog } from "@/lib/types";
import { pageHeading, pageText, pageTitle, panel, secondaryButton, skeleton, tabButton, tabList, verdictBadge, type VerdictStyle } from "@/lib/ui";

const tableWrap = `${panel} scroll-hint`;
const table = "w-full text-left whitespace-nowrap [&_td]:h-12 [&_td]:px-3.5 [&_td]:py-1.5 [&_th]:h-10 [&_th]:px-3.5 [&_th]:font-semibold [&_tr]:border-b [&_tr]:border-line [&_tbody_tr:last-child]:border-b-0";
const stat = "flex flex-wrap content-center items-baseline gap-x-2.5 gap-y-1 border-r border-line p-4 last:border-r-0 max-md:min-h-24 max-md:p-2.5";
const statLabel = "w-full text-muted max-md:text-xs";
const statValue = "text-2xl font-bold max-md:text-lg";
const statNote = "text-xs text-muted";

type AdminTab = "users" | "logs";
type LogFilter = "all" | "blocked" | "warned" | "allowed";

const LOG_PAGE = 200;

// The API sends UTC timestamps without an offset, which browsers would read as local time.
function parseDate(value: string) {
  return new Date(/(Z|[+-]\d\d:\d\d)$/.test(value) ? value : `${value}Z`);
}

function verdictOf(log: ScanLog): { style: VerdictStyle; label: string } {
  if (log.notes === NOT_SCANNED) return { style: "unknown", label: "Not scanned" };
  if (log.verdict === "allowed") return { style: "allow", label: "Safe" };
  return log.verdict === "warned" ? { style: "warn", label: "Suspicious" } : { style: "block", label: "Phishing" };
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = parseDate(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function SkeletonRows({ columns, label }: { columns: number; label: string }) {
  return [0, 1, 2, 3].map((row) => (
    <tr key={row}>
      {Array.from({ length: columns }, (_, column) => (
        <td key={column}>
          {row === 0 && column === 0 ? <span className={skeleton} role="status" aria-label={label} /> : <span className={skeleton} />}
        </td>
      ))}
    </tr>
  ));
}

export function AdminPage() {
  const { token } = useSession();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<ScanLog[]>([]);
  const [tab, setTab] = useState<AdminTab>("users");
  const [filter, setFilter] = useState<LogFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const showToast = useToast();

  const signedIn = Boolean(token);
  // Keyed on signedIn, not token: a token refresh must not reset the loaded logs.
  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      api<AdminUser[]>("/admin/users", token),
      api<ScanLog[]>(`/admin/logs?limit=${LOG_PAGE}`, token),
    ])
      .then(([members, scanLogs]) => {
        if (active) {
          setUsers(members);
          setLogs(scanLogs);
          setHasMore(scanLogs.length === LOG_PAGE);
        }
      })
      .catch((issue: unknown) => {
        if (active) setError(issue instanceof Error ? issue.message : "Could not load admin data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [signedIn]);

  async function loadOlder() {
    setLoadingMore(true);
    try {
      const older = await api<ScanLog[]>(`/admin/logs?limit=${LOG_PAGE}&offset=${logs.length}`, token);
      // New scans shift the offset, so a page can repeat rows we already have.
      const known = new Set(logs.map((log) => log.id));
      setLogs([...logs, ...older.filter((log) => !known.has(log.id))]);
      setHasMore(older.length === LOG_PAGE);
    } catch (issue) {
      showToast("error", issue instanceof Error ? issue.message : "Could not load older scans.");
    } finally {
      setLoadingMore(false);
    }
  }

  const logsLastWeek = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return logs.filter((log) => parseDate(log.ts).getTime() >= cutoff);
  }, [logs]);

  const visibleLogs = useMemo(
    () => filter === "all" ? logs : logs.filter((log) => log.verdict === filter && (filter !== "allowed" || log.notes !== NOT_SCANNED)),
    [filter, logs],
  );
  // Older scans from this week may not be loaded yet, so the counts are minimums.
  const atLeast = hasMore && logsLastWeek.length === logs.length ? "+" : "";

  if (error) {
    return (
      <section>
        <div className={pageHeading}><div><h1 className={pageTitle}>Admin</h1><p className={pageText}>Workspace members and recent URL scans.</p></div></div>
        <div className={`${panel} grid gap-1.5 p-5 text-muted`} role="alert">
          <strong className="text-ink">Admin access is unavailable</strong>
          <span>{error}</span>
          <span>Sign in with an administrator account to view workspace data.</span>
        </div>
      </section>
    );
  }

  return (
    <section>
      <div className={pageHeading}>
        <div><h1 className={pageTitle}>Admin</h1><p className={pageText}>Workspace members and recent URL scans.</p></div>
      </div>
      <section className={`${panel} mb-7 grid grid-cols-3`} aria-label="Workspace overview">
        <article className={stat}><span className={statLabel}>Members</span><strong className={statValue}>{loading ? "—" : users.length}</strong></article>
        <article className={stat}><span className={statLabel}>Scans (7d)</span><strong className={statValue}>{loading ? "—" : `${logsLastWeek.length}${atLeast}`}</strong>{!loading && <small className={statNote}>{logsLastWeek.filter((log) => log.verdict === "allowed" && log.notes !== NOT_SCANNED).length}{atLeast} safe</small>}</article>
        <article className={stat}><span className={statLabel}>Phishing blocked</span><strong className={`${statValue} text-red-600 dark:text-red-400`}>{loading ? "—" : `${logsLastWeek.filter((log) => log.verdict === "blocked").length}${atLeast}`}</strong>{!loading && <small className={statNote}>{logsLastWeek.filter((log) => log.verdict === "warned").length}{atLeast} suspicious</small>}</article>
      </section>
      <div className={tabList} role="tablist" aria-label="Admin data">
        <button type="button" role="tab" aria-selected={tab === "users"} className={tabButton(tab === "users")} onClick={() => setTab("users")}>Users</button>
        <button type="button" role="tab" aria-selected={tab === "logs"} className={tabButton(tab === "logs")} onClick={() => setTab("logs")}>Scan logs</button>
      </div>
      {tab === "users" ? (
        <div className={tableWrap}>
          <table className={`${table} min-w-150`}>
            <thead><tr><th>User</th><th>Role</th><th>Entries</th><th>Joined</th></tr></thead>
            <tbody>
              {loading ? <SkeletonRows columns={4} label="Loading users" /> :
                users.map((member) => (
                  <tr key={member.id}>
                    <td><strong className="block font-semibold">{member.name}</strong><span className="block text-xs text-muted">{member.email}</span></td>
                    <td><span className={`rounded-full px-2 py-1 text-xs ${member.role === "admin" ? "bg-brand/15 text-brand" : "bg-hover text-muted"}`}>{member.role}</span></td>
                    <td>{member.entries}</td>
                    <td>{formatDate(member.created_at)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className={tabList} aria-label="Filter scan logs">
            {(["all", "blocked", "warned", "allowed"] as const).map((item) => (
              <button key={item} type="button" className={tabButton(filter === item)} onClick={() => setFilter(item)}>
                {item === "all" ? "All" : item === "blocked" ? "Phishing" : item === "warned" ? "Suspicious" : "Safe"}
              </button>
            ))}
          </div>
          <div className={tableWrap}>
            <table className={`${table} min-w-160`}>
              <thead><tr><th>URL</th><th>Verdict</th><th className="text-right">Score</th><th>User</th><th>Scanned</th></tr></thead>
              <tbody>
                {loading ? <SkeletonRows columns={5} label="Loading scan logs" /> :
                  visibleLogs.map((log) => (
                    <tr key={log.id}>
                      <td><code className="block max-w-87 truncate text-xs max-md:max-w-43" title={log.url}>{log.url}</code></td>
                      <td><span className={verdictBadge(verdictOf(log).style)}>{verdictOf(log).label}</span></td>
                      <td className="text-right">{log.probability === null || log.notes === NOT_SCANNED ? "—" : Math.round(log.probability * 100)}</td>
                      <td>{log.user || "—"}</td>
                      <td>{formatDate(log.ts)}</td>
                    </tr>
                  ))}
                {!loading && visibleLogs.length === 0 && <tr><td colSpan={5} className="text-center text-muted">No scans match this filter.</td></tr>}
              </tbody>
            </table>
          </div>
          {hasMore && <button type="button" className={`${secondaryButton} mt-3.5 ml-[50%] -translate-x-1/2`} disabled={loadingMore} onClick={loadOlder}>{loadingMore ? "Loading…" : "Load older scans"}</button>}
        </>
      )}
    </section>
  );
}
