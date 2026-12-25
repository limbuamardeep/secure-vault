import type { Notice } from "@/lib/types";

// Tailwind class lists shared by more than one component.
export const panel = "rounded-xl border border-line bg-panel";
export const primaryButton = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg bg-brand px-3 text-sm font-semibold whitespace-nowrap text-on-brand hover:brightness-95 disabled:cursor-wait disabled:opacity-70 max-md:min-h-11";
export const secondaryButton = "inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line bg-panel px-3 text-sm text-ink hover:bg-hover disabled:opacity-70 max-md:min-h-11";
export const dangerButton = "inline-flex min-h-9 items-center justify-center rounded-lg bg-red-700 px-3 text-sm font-semibold text-white hover:bg-red-800 max-md:min-h-11";
export const iconButton = "grid size-7 place-items-center rounded-md hover:bg-hover disabled:cursor-wait disabled:opacity-50 max-md:size-11";
// 16px text on phones stops iOS zooming in on focus.
export const field = "h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm font-normal text-ink placeholder:text-muted max-md:h-11 max-md:text-base";
export const fieldLabel = "grid gap-1.5 text-xs font-semibold text-muted";
export const bareInput = "w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted max-md:text-base";
export const inputShell = "flex items-center gap-2 rounded-lg border border-line bg-panel px-3 text-muted focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20";
export const pageHeading = "mb-6 flex items-center justify-between gap-5 max-md:items-start max-md:gap-2";
export const pageTitle = "font-display text-xl font-bold tracking-tight";
export const pageText = "mt-1 text-muted max-md:text-xs";
export const skeleton = "inline-block h-3 w-[70%] animate-pulse rounded-md bg-hover";
export const tabList = "mb-4 flex w-max gap-0.5 rounded-lg bg-hover p-1";

export const tabButton = (active: boolean) =>
  `h-7 rounded-md px-2.5 text-xs max-md:h-11 max-md:min-w-11 ${active ? "bg-panel text-ink shadow-sm" : "text-muted"}`;

const noticeColors = {
  success: "bg-emerald-50 text-emerald-800",
  error: "bg-red-50 text-red-700",
  info: "bg-slate-100 text-slate-600",
};
export const noticeBox = (kind: Notice["kind"]) =>
  `flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-xs leading-normal ${noticeColors[kind]}`;

export type VerdictStyle = "allow" | "warn" | "block" | "unknown";
const badgeColors: Record<VerdictStyle, string> = {
  allow: "border-teal-200 bg-teal-50 text-teal-700",
  warn: "border-amber-200 bg-amber-50 text-amber-800",
  block: "border-red-200 bg-red-50 text-red-700",
  unknown: "border-line bg-hover text-muted",
};
export const verdictBadge = (style: VerdictStyle) =>
  `inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${badgeColors[style]}`;
