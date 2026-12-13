/**
 * Where site content lives, and every write the site makes.
 *
 * Reads: public JSON and images from /content on the site's own domain
 * (CloudFront serves them from the content/ prefix of the site bucket).
 *
 * Writes: through the site's own API at /api/* (a Lambda behind CloudFront,
 * see infra/api). The browser never holds AWS keys:
 *  - admin saves and uploads ask /api/sign for a short-lived upload URL
 *  - comments, visit tracking and contact-form logs post to the API
 *  - analytics and form submissions are private, read back through the API
 */

/** Base URL of site content. Same origin by default, so no CORS is needed. */
export const CONTENT_BASE: string = (import.meta.env.VITE_CONTENT_BASE || "/content").replace(/\/+$/, "");

/** Public URL of an object in the content bucket. */
export function contentUrl(key: string): string {
  return `${CONTENT_BASE}/${key}`;
}

// ── Admin session ────────────────────────────────────────────────────────────

const TOKEN_KEY = "lf_admin_token";

interface StoredToken {
  token: string;
  expiresAt: number;
}

export function getAdminToken(): string | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const t = JSON.parse(raw) as StoredToken;
    if (t.expiresAt <= Date.now()) {
      sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    return t.token;
  } catch {
    return null;
  }
}

export const isAdminLoggedIn = () => getAdminToken() !== null;

export function adminLogout(): void {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function api<T>(method: "GET" | "POST" | "PUT", path: string, body?: unknown, admin = false): Promise<T> {
  const headers: Record<string, string> = {};
  let payload: string | undefined;
  if (body !== undefined) {
    payload = JSON.stringify(body);
    headers["content-type"] = "application/json";
    // CloudFront's signed connection to the Lambda needs the body's hash.
    headers["x-amz-content-sha256"] = await sha256Hex(payload);
  }
  if (admin) {
    const token = getAdminToken();
    if (!token) throw new ApiError("Please log in again.", 401);
    headers["x-admin-token"] = token;
  }
  const res = await fetch(path, { method, headers, body: payload });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && admin) adminLogout();
    const msg = (data && typeof data.error === "string" && data.error) || `Request failed (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return data as T;
}

export async function adminLogin(password: string): Promise<void> {
  const t = await api<StoredToken>("POST", "/api/login", { password });
  sessionStorage.setItem(TOKEN_KEY, JSON.stringify(t));
}

// ── Admin writes ─────────────────────────────────────────────────────────────

/** Store an object in the content bucket (admin only). */
export async function putObject(key: string, body: BodyInit, contentType: string): Promise<void> {
  const { url } = await api<{ url: string; publicUrl: string }>("POST", "/api/sign", { key }, true);
  const res = await fetch(url, { method: "PUT", body, headers: { "Content-Type": contentType } });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    const code = txt.match(/<Code>([^<]+)<\/Code>/)?.[1] ?? res.status;
    const msg = txt.match(/<Message>([^<]+)<\/Message>/)?.[1] ?? res.statusText;
    throw new Error(`Upload failed: ${code} ${msg}`);
  }
}

/** Private data files, readable only by the admin. */
export type PrivateKey = "analytics/live-feed.json" | "analytics/history.json" | "analytics/form-submissions.json";

export const readPrivateJson = <T>(key: PrivateKey) =>
  api<T[]>("GET", `/api/private?key=${encodeURIComponent(key)}`, undefined, true);

export const writePrivateJson = (key: PrivateKey, data: unknown[]) =>
  api<{ ok: true }>("PUT", `/api/private?key=${encodeURIComponent(key)}`, data, true);

// ── Public writes ────────────────────────────────────────────────────────────

export const postComment = <T>(slug: string, username: string, content: string, website = "") =>
  api<T[]>("POST", "/api/comments", { slug, username, content, website });

export const sendVisit = (event: object) => api<{ ok: true }>("POST", "/api/track", { event });

export interface TestimonialSubmission {
  name: string;
  detail: string;
  rating: number;
  review: string;
  /** Honeypot: must stay empty. */
  website: string;
  /** Time spent on the form, for bot filtering. */
  elapsedMs: number;
}

export const submitTestimonial = (t: TestimonialSubmission) => api<{ ok: true }>("POST", "/api/testimonials", t);

export const sendFormSubmission = (submission: object) => api<{ ok: true }>("POST", "/api/form", { submission });
