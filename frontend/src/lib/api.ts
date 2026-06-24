import { useAuthStore } from "@/store/authStore";

/** Base URL: prefer VITE_API_URL, else rely on the Vite dev proxy (/api). */
const BASE = import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "";

export type Query = Record<string, string | number | boolean | undefined | null>;

function buildUrl(path: string, query?: Query | object): string {
  const url = `${BASE}${path.startsWith("/") ? "" : "/"}${path}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request<T>(
  method: string,
  path: string,
  opts?: { query?: Query | object; body?: unknown; raw?: false; headers?: Record<string, string> }
): Promise<T>;
async function request<T>(
  method: string,
  path: string,
  opts?: { query?: Query | object; body?: unknown; raw?: true; headers?: Record<string, string> }
): Promise<Response>;
async function request<T>(
  method: string,
  path: string,
  opts: { query?: Query | object; body?: unknown; raw?: boolean; headers?: Record<string, string> } = {}
): Promise<T | Response> {
  const token = useAuthStore.getState().token;
  const headers: Record<string, string> = { ...opts.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  if (opts.body && !(opts.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(buildUrl(path, opts.query), {
    method,
    headers,
    body: opts.body instanceof FormData ? opts.body : opts.body ? JSON.stringify(opts.body) : undefined,
  });

  if (res.status === 401) {
    // Token expired/invalid — clear and bounce to login.
    useAuthStore.getState().logout();
    if (!window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
    throw new ApiError("Session expired. Please log in again.", 401);
  }

  if (!res.ok) {
    let payload: unknown;
    try {
      payload = await res.json();
    } catch {
      payload = undefined;
    }
    const message =
      (payload && typeof payload === "object" && "error" in payload
        ? String((payload as { error: unknown }).error)
        : res.statusText) || "Request failed";
    throw new ApiError(message, res.status, payload);
  }

  if (opts.raw) return res;
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    return (await res.json()) as T;
  }
  return undefined as unknown as T;
}

export const api = {
  get: <T>(path: string, query?: Query | object) => request<T>("GET", path, { query }),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, { body }),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, { body }),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, { body }),
  del: <T>(path: string) => request<T>("DELETE", path),
  upload: <T>(path: string, formData: FormData) => request<T>("POST", path, { body: formData }),
  blob: (path: string) => request<Response>("GET", path, { raw: true }),
};

/** Resolve a relative /uploads URL against the backend base (prod) or proxy (dev). */
export function assetUrl(p?: string | null): string {
  if (!p) return "";
  if (/^https?:/.test(p)) return p;
  const uploadsBase = import.meta.env.VITE_UPLOADS_URL?.replace(/\/$/, "") || BASE;
  return `${uploadsBase}${p}`;
}
