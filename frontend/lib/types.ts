export type Entry = {
  id: number;
  title: string;
  username: string;
  url: string;
  category: string;
  favorite: boolean;
  created_at: string | null;
};

export type User = {
  id: number;
  email: string;
  first_name: string;
  role: "admin" | "user";
};

export type AdminUser = {
  id: number;
  email: string;
  name: string;
  role: string;
  created_at: string | null;
  entries: number;
};

export type ScanLog = {
  id: number;
  ts: string;
  user: string | null;
  url: string;
  verdict: "allowed" | "warned" | "blocked";
  probability: number | null;
  notes: string | null;
};

// The API reports "allow" when its phishing model is missing; never show that as safe.
export const NOT_SCANNED = "model unavailable";

export type Notice = {
  message: string;
  kind: "success" | "error" | "info";
};
