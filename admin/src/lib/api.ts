/**
 * HTTP client for the Jan Sampark API.
 *
 * - The access token (15 min) lives in memory only; the refresh token lives in
 *   localStorage so a reload keeps the session.
 * - Refresh tokens rotate and a reused token revokes the whole session family,
 *   so refreshing is single-flight inside a tab and serialised across tabs
 *   with the Web Locks API.
 * - On a 401 the request is retried once after a refresh.
 */

const rawBase = (import.meta.env.VITE_API_URL ?? 'http://localhost:4000').trim().replace(/\/+$/, '');
/** Origin of the API, e.g. http://localhost:4000 (accepts a value with or without /api/v1). */
export const API_ORIGIN = rawBase.replace(/\/api\/v1$/, '');
export const API_BASE = `${API_ORIGIN}/api/v1`;

/** Turns a server-relative file URL (/api/v1/files/...) into an absolute one. */
export const absoluteUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${API_ORIGIN}${path}`);

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;
  readonly details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    const fields = (details as { fields?: Record<string, string> } | undefined)?.fields;
    this.fields = fields && typeof fields === 'object' ? fields : {};
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;

/** A message fit to show a person, whatever was thrown. */
export function errorMessage(e: unknown, fallback = 'Something went wrong. Please try again.') {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error && e.message) return e.message;
  return fallback;
}

// ── Tokens ──────────────────────────────────────────────────────────────────

const REFRESH_KEY = 'jansampark.refreshToken';
let accessToken: string | null = null;
const expiryListeners = new Set<() => void>();

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt?: string;
}

export const session = {
  hasRefreshToken: () => !!localStorage.getItem(REFRESH_KEY),
  refreshToken: () => localStorage.getItem(REFRESH_KEY),
  set(tokens: SessionTokens) {
    accessToken = tokens.accessToken;
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);
  },
  clear() {
    accessToken = null;
    localStorage.removeItem(REFRESH_KEY);
  },
  /** Called when the session cannot be renewed; the auth provider signs the user out. */
  onExpired(listener: () => void) {
    expiryListeners.add(listener);
    return () => void expiryListeners.delete(listener);
  },
};

function sessionExpired() {
  session.clear();
  expiryListeners.forEach((l) => l());
}

let inflightRefresh: Promise<boolean> | null = null;

async function rotate(): Promise<boolean> {
  const attempt = async (): Promise<boolean> => {
    const token = localStorage.getItem(REFRESH_KEY);
    if (!token) return false;
    let res: Response;
    try {
      res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: token }),
      });
    } catch {
      throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check the connection and try again.');
    }
    if (!res.ok) {
      // Another tab may have rotated the token while this request was in flight.
      const latest = localStorage.getItem(REFRESH_KEY);
      if (latest && latest !== token) return attempt();
      return false;
    }
    const data = (await res.json()) as SessionTokens;
    session.set(data);
    return true;
  };
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('jansampark-refresh', attempt);
  }
  return attempt();
}

/** Renews the access token. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  inflightRefresh ??= rotate().finally(() => {
    inflightRefresh = null;
  });
  return inflightRefresh;
}

// ── Requests ────────────────────────────────────────────────────────────────

export type QueryValue = string | number | boolean | null | undefined | string[];
export type Query = Record<string, QueryValue>;

export function buildUrl(path: string, query?: Query) {
  const url = new URL(`${API_BASE}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      if (Array.isArray(value)) {
        if (value.length) url.searchParams.set(key, value.join(','));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

interface RequestOptions {
  query?: Query;
  body?: unknown;
  form?: FormData;
  signal?: AbortSignal;
  raw?: boolean;
}

const NO_REFRESH = ['/auth/staff/login', '/auth/refresh', '/auth/logout'];

async function request<T>(method: string, path: string, opts: RequestOptions = {}, retried = false): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';

  // A reload leaves no access token in memory; renew it before the first call.
  if (!accessToken && !retried && !NO_REFRESH.includes(path) && session.hasRefreshToken()) {
    const ok = await refreshSession();
    if (!ok) {
      sessionExpired();
      throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has ended. Please sign in again.');
    }
    return request<T>(method, path, opts, true);
  }

  let res: Response;
  try {
    res = await fetch(buildUrl(path, opts.query), {
      method,
      headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
      signal: opts.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Check the connection and try again.');
  }

  if (res.status === 401 && !retried && !NO_REFRESH.includes(path)) {
    const ok = await refreshSession();
    if (ok) return request<T>(method, path, opts, true);
    sessionExpired();
    throw new ApiError(401, 'SESSION_EXPIRED', 'Your session has ended. Please sign in again.');
  }

  if (!res.ok) {
    let code = 'HTTP_' + res.status;
    let message = res.status === 403 ? 'You do not have permission to do this' : 'Something went wrong. Please try again.';
    let details: unknown;
    try {
      const data = (await res.json()) as { error?: { code?: string; message?: string; details?: unknown } };
      if (data.error) {
        code = data.error.code ?? code;
        message = data.error.message ?? message;
        details = data.error.details;
      }
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(res.status, code, message, details);
  }

  if (opts.raw) return res as unknown as T;
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) => request<T>('GET', path, { query, signal }),
  post: <T>(path: string, body?: unknown, query?: Query) => request<T>('POST', path, { body: body ?? {}, query }),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, { body }),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, { body }),
  del: <T = void>(path: string) => request<T>('DELETE', path),

  /** Uploads one file (multipart "file" + "purpose"). */
  upload: <T>(file: File, purpose: 'COMPLAINT_ATTACHMENT' | 'PUBLIC_ASSET') => {
    const form = new FormData();
    form.append('purpose', purpose);
    form.append('file', file);
    return request<T>('POST', '/files', { form });
  },

  /** Fetches a protected export with the Bearer header and saves it under the server's filename. */
  async download(path: string, query?: Query, fallbackName = 'export') {
    const res = await request<Response>('GET', path, { query, raw: true });
    const blob = await res.blob();
    const name = filenameFrom(res.headers.get('Content-Disposition')) ?? fallbackName;
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 10_000);
    return name;
  },
};

function filenameFrom(disposition: string | null) {
  if (!disposition) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) return decodeURIComponent(star[1].trim());
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : null;
}
