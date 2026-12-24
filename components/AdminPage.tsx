"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useSession } from "@/components/SessionProvider";
import type { AdminUser, ScanLog } from "@/lib/types";

type AdminTab = "users" | "logs";
type LogFilter = "all" | "blocked" | "warned" | "allowed";

function formatDate(value: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function AdminPage() {
  const { token } = useSession();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<ScanLog[]>([]);
  const [tab, setTab] = useState<AdminTab>("users");
  const [filter, setFilter] = useState<LogFilter>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      api<AdminUser[]>("/admin/users", token),
      api<ScanLog[]>("/admin/logs?limit=200", token),
    ])
      .then(([members, scanLogs]) => {
        if (active) {
          setUsers(members);
          setLogs(scanLogs);
        }
      })
      .catch((issue: unknown) => {
        if (active) setError(issue instanceof Error ? issue.message : "Could not load admin data.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  const logsLastWeek = useMemo(() => {
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    return logs.filter((log) => new Date(log.ts).getTime() >= cutoff);
  }, [logs]);

  const visibleLogs = useMemo(
    () => filter === "all" ? logs : logs.filter((log) => log.verdict === filter),
    [filter, logs],
  );

  if (error) {
    return (
      <section className="page-view admin-view">
        <div className="page-heading"><div><h1>Admin</h1><p>Workspace members and recent URL scans.</p></div></div>
        <div className="admin-error" role="alert">
          <strong>Admin access is unavailable</strong>
          <span>{error}</span>
          <span>Sign in with an administrator account to view workspace data.</span>
        </div>
      </section>
    );
  }

  return (
    <section className="page-view admin-view">
      <div className="page-heading">
        <div><h1>Admin</h1><p>Workspace members and every URL scanned in the last 7 days.</p></div>
      </div>
      <section className="admin-stats" aria-label="Workspace overview">
        <article><span>Members</span><strong>{loading ? "—" : users.length}</strong></article>
        <article><span>Scans (7d)</span><strong>{loading ? "—" : logsLastWeek.length}</strong><small>{logsLastWeek.filter((log) => log.verdict === "allowed").length} safe</small></article>
        <article><span>Phishing blocked</span><strong className="blocked-stat">{loading ? "—" : logsLastWeek.filter((log) => log.verdict === "blocked").length}</strong><small>{logsLastWeek.filter((log) => log.verdict === "warned").length} suspicious</small></article>
      </section>
      <div className="admin-tabs" role="tablist" aria-label="Admin data">
        <button type="button" role="tab" aria-selected={tab === "users"} className={tab === "users" ? "active" : ""} onClick={() => setTab("users")}>Users</button>
        <button type="button" role="tab" aria-selected={tab === "logs"} className={tab === "logs" ? "active" : ""} onClick={() => setTab("logs")}>Scan logs</button>
      </div>
      {tab === "users" ? (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead><tr><th>User</th><th>Role</th><th>Entries</th><th>Joined</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={4} className="table-message">Loading users…</td></tr> :
                users.map((member) => (
                  <tr key={member.id}>
                    <td><strong>{member.name}</strong><span>{member.email}</span></td>
                    <td><span className={`role-pill ${member.role === "admin" ? "role-admin" : ""}`}>{member.role}</span></td>
                    <td>{member.entries}</td>
                    <td>{formatDate(member.created_at)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="log-filters" aria-label="Filter scan logs">
            {(["all", "blocked", "warned", "allowed"] as const).map((item) => (
              <button key={item} type="button" className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>
                {item === "all" ? "All" : item === "blocked" ? "Phishing" : item === "warned" ? "Suspicious" : "Safe"}
              </button>
            ))}
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table scan-table">
              <thead><tr><th>URL</th><th>Verdict</th><th>Score</th><th>User</th><th>Scanned</th></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={5} className="table-message">Loading scan logs…</td></tr> :
                  visibleLogs.map((log) => (
                    <tr key={log.id}>
                      <td><code>{log.url}</code></td>
                      <td><span className={`verdict-badge verdict-${log.verdict === "allowed" ? "allow" : log.verdict === "warned" ? "warn" : "block"}`}>{log.verdict === "allowed" ? "Safe" : log.verdict === "warned" ? "Suspicious" : "Phishing"}</span></td>
                      <td>{Math.round((log.probability || 0) * 100)}</td>
                      <td>{log.user || "—"}</td>
                      <td>{formatDate(log.ts)}</td>
                    </tr>
                  ))}
                {!loading && visibleLogs.length === 0 && <tr><td colSpan={5} className="table-message">No scans match this filter.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
