import { ApiError, type ApiErrorBody } from './types';

const DEFAULT_API_BASE = '/wp-json/nivas/v1';
// Dev-only: path matches local WP COOKIEPATH (/nivas/) so browser sends WP auth cookies.
// Production keeps same-origin /wp-json/nivas/v1 (WordPress serves frontend/API on same origin).
const DEV_DEFAULT_API_BASE = '/nivas/wp-json/nivas/v1';

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  credentials?: RequestCredentials;
  /**
   * X-WP-Nonce behavior:
   * - undefined (default): auto-attach current in-memory nonce when available
   * - string: use provided nonce
   * - null: do not attach a nonce (public/bootstrap requests)
   */
  nonce?: string | null;
  idempotencyKey?: string | null;
  skipAuthNonce?: boolean;
};

let nonceGetter: (() => string | null) | null = null;
let nonceRefresher: (() => Promise<string>) | null = null;

export function setNonceGetter(fn: (() => string | null) | null): void {
  nonceGetter = fn;
}

export function setNonceRefresher(fn: (() => Promise<string>) | null): void {
  nonceRefresher = fn;
}

const NONCE_ERROR_CODES = new Set(['rest_cookie_invalid_nonce', 'nivas_invalid_nonce', 'nivas_missing_nonce']);

function isNonceError(status: number, code: string): boolean {
  return status === 403 && NONCE_ERROR_CODES.has(code);
}

function joinUrl(base: string, path: string): string {
  const b = base.replace(/\/+$/, '');
  const p = path.startsWith('/') ? path : `/${path}`;
  return `${b}${p}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function getApiBaseUrl(): string {
  const envBase = (import.meta.env.VITE_NIVAS_API_BASE_URL as string | undefined)?.trim();
  if (envBase) return envBase;
  return import.meta.env.DEV ? DEV_DEFAULT_API_BASE : DEFAULT_API_BASE;
}

async function doFetch(url: string, init: RequestInit): Promise<{ response: Response; payload: unknown }> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError({ message: 'Request was cancelled.', status: 0, code: 'nivas_request_aborted', isNetworkError: true });
    }
    throw new ApiError({
      message: 'Network error. Please check your connection and try again.',
      status: 0,
      code: 'nivas_network_error',
      isNetworkError: true,
    });
  }

  const contentType = response.headers.get('content-type') || '';
  let payload: unknown = undefined;
  if (response.status !== 204) {
    if (contentType.includes('application/json')) {
      try {
        payload = await response.json();
      } catch {
        payload = undefined;
      }
    } else {
      const text = await response.text().catch(() => '');
      payload = text || undefined;
    }
  }
  return { response, payload };
}

function toApiError(response: Response, payload: unknown): ApiError {
  const bodyObj = isRecord(payload) ? (payload as ApiErrorBody) : undefined;
  const message =
    (bodyObj && typeof bodyObj.message === 'string' && bodyObj.message) ||
    `Request failed (${response.status}).`;
  const code =
    (bodyObj && typeof bodyObj.code === 'string' && bodyObj.code) ||
    `http_${response.status}`;
  return new ApiError({ message, status: response.status, code, details: bodyObj?.data });
}

function buildHeaders(
  headers: Record<string, string>,
  resolvedNonce: string | null,
  idempotencyKey: string | null | undefined,
  hasJsonBody: boolean,
): Record<string, string> {
  const finalHeaders: Record<string, string> = { ...headers };
  if (hasJsonBody && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (resolvedNonce) {
    finalHeaders['X-WP-Nonce'] = resolvedNonce;
  }
  if (idempotencyKey) {
    finalHeaders['Idempotency-Key'] = idempotencyKey;
  }
  return finalHeaders;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    signal,
    credentials = 'include',
    nonce,
    idempotencyKey,
    skipAuthNonce = false,
  } = options;

  const url = joinUrl(getApiBaseUrl(), path);
  const isBootstrapNonceRoute = path === '/broker/auth/nonce';
  const shouldAutoAttach = nonce === undefined && !skipAuthNonce;

  const doRequest = async (resolvedNonce: string | null): Promise<{ response: Response; payload: unknown }> => {
    return doFetch(url, {
      method,
      headers: buildHeaders(headers, resolvedNonce, idempotencyKey, body !== undefined),
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials,
      signal,
    });
  };

  const initialNonce = nonce === undefined ? (shouldAutoAttach ? (nonceGetter?.() ?? null) : null) : nonce;
  let { response, payload } = await doRequest(initialNonce);

  // Bounded retry: only GET, only nonce errors, never bootstrap nonce route, max once.
  if (!response.ok && method === 'GET' && !isBootstrapNonceRoute && nonceRefresher) {
    const bodyObj = isRecord(payload) ? (payload as ApiErrorBody) : undefined;
    const code = (bodyObj && typeof bodyObj.code === 'string' && bodyObj.code) || `http_${response.status}`;
    if (isNonceError(response.status, code)) {
      try {
        const freshNonce = await nonceRefresher();
        if (freshNonce) {
          ({ response, payload } = await doRequest(freshNonce));
        }
      } catch {
        // If refresh fails, fall through to original error handling below.
      }
    }
  }

  if (!response.ok) {
    throw toApiError(response, payload);
  }

  return payload as T;
}

export async function apiRequestMultipart<T>(
  path: string,
  formData: FormData,
  options: Omit<ApiRequestOptions, 'method' | 'body'> & { method?: 'POST' | 'PUT' | 'PATCH' } = {},
): Promise<T> {
  const {
    method = 'POST',
    headers = {},
    signal,
    credentials = 'include',
    nonce,
    idempotencyKey,
    skipAuthNonce = false,
  } = options;

  const url = joinUrl(getApiBaseUrl(), path);
  const shouldAutoAttach = nonce === undefined && !skipAuthNonce;
  const resolvedNonce = nonce === undefined ? (shouldAutoAttach ? (nonceGetter?.() ?? null) : null) : nonce;

  // IMPORTANT: do not set Content-Type for FormData; browser sets multipart boundary.
  const finalHeaders = buildHeaders(headers, resolvedNonce, idempotencyKey, false);
  const { response, payload } = await doFetch(url, {
    method,
    headers: finalHeaders,
    body: formData,
    credentials,
    signal,
  });

  if (!response.ok) {
    throw toApiError(response, payload);
  }

  return payload as T;
}

export const api = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  postMultipart: <T>(path: string, formData: FormData, options?: Omit<ApiRequestOptions, 'method' | 'body'>) =>
    apiRequestMultipart<T>(path, formData, { ...options, method: 'POST' }),
};
