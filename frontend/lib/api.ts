export type ApiError = Error & { status?: number; level?: string };

const apiBase = (
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5000"
).replace(/\/$/, "");

export async function api<T>(
  path: string,
  token?: string | null,
  body?: unknown,
  method?: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method: method || (body ? "POST" : "GET"),
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
    });
  } catch {
    throw new Error(`Could not reach the vault server at ${apiBase}.`);
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as {
      error?: string;
      level?: string;
    };
    const error = new Error(
      payload.error || `Request failed (${response.status}).`,
    ) as ApiError;
    error.status = response.status;
    error.level = payload.level;
    if (token && response.status === 401) window.dispatchEvent(new CustomEvent("session-expired", { detail: token }));
    throw error;
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}
