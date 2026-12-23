import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, setNonceGetter, setNonceRefresher } from '../../../api/client';
import { ApiError, type LoginRequest, type LoginResponse, type MeResponse, type NonceResponse } from '../../../api/types';
import { AuthContext } from './AuthContext';
import type { AuthState } from './authTypes';

const INITIAL_STATE: AuthState = {
  status: 'loading',
  profile: null,
  nonce: null,
  error: null,
  nonceMissingForSession: false,
};

const NONCE_ERROR_CODES = new Set(['rest_cookie_invalid_nonce', 'nivas_invalid_nonce', 'nivas_missing_nonce']);

function isNonceError(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 403 && NONCE_ERROR_CODES.has(err.code);
}

function isUnauthorized(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 401;
}

function isCapabilityForbidden(err: unknown): err is ApiError {
  return err instanceof ApiError && err.status === 403 && !NONCE_ERROR_CODES.has(err.code);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(INITIAL_STATE);
  const nonceRef = useRef<string | null>(null);
  const bootstrappedRef = useRef(false);
  const bootstrapPromiseRef = useRef<Promise<void> | null>(null);
  const nonceRefreshPromiseRef = useRef<Promise<string> | null>(null);

  const clearSession = useCallback((error: string | null = null) => {
    nonceRef.current = null;
    nonceRefreshPromiseRef.current = null;
    setState({ status: 'unauthenticated', profile: null, nonce: null, error, nonceMissingForSession: false });
  }, []);

  const fetchFreshNonce = useCallback(async (signal?: AbortSignal): Promise<string> => {
    if (nonceRefreshPromiseRef.current) {
      return nonceRefreshPromiseRef.current;
    }
    const promise = (async () => {
      const res = await api.get<NonceResponse>('/broker/auth/nonce', { signal, nonce: null });
      const nonce = res?.data?.rest_nonce;
      if (!nonce || typeof nonce !== 'string') {
        throw new ApiError({ message: 'Could not obtain a REST nonce.', status: 500, code: 'nivas_nonce_bootstrap_failed' });
      }
      nonceRef.current = nonce;
      setState((s) => (s.status === 'authenticated' ? { ...s, nonce, nonceMissingForSession: false } : s));
      return nonce;
    })();

    nonceRefreshPromiseRef.current = promise;
    try {
      return await promise;
    } finally {
      if (nonceRefreshPromiseRef.current === promise) {
        nonceRefreshPromiseRef.current = null;
      }
    }
  }, []);

  // Register nonce getter/refresher for the single API client (no circular import).
  useEffect(() => {
    setNonceGetter(() => nonceRef.current);
    setNonceRefresher(() => fetchFreshNonce());
    return () => {
      setNonceGetter(null);
      setNonceRefresher(null);
    };
  }, [fetchFreshNonce]);

  const refreshSession = useCallback(async () => {
    if (bootstrapPromiseRef.current) {
      return bootstrapPromiseRef.current;
    }

    const run = (async () => {
      setState((s) => ({ ...s, status: 'loading', error: null }));
      try {
        // 1) Bootstrap nonce first (exact GET route has narrow backend exemption for cookie-nonce deadlock).
        const nonce = await fetchFreshNonce();

        // 2) Restore profile with X-WP-Nonce attached.
        const me = await api.get<MeResponse>('/broker/me');
        const profile = me?.data?.profile ?? null;
        if (!profile) {
          clearSession();
          return;
        }

        setState({
          status: 'authenticated',
          profile,
          nonce: nonceRef.current ?? nonce,
          error: null,
          nonceMissingForSession: false,
        });
      } catch (err) {
        if (isUnauthorized(err)) {
          clearSession();
          return;
        }
        if (isCapabilityForbidden(err)) {
          nonceRef.current = null;
          nonceRefreshPromiseRef.current = null;
          setState({
            status: 'error',
            profile: null,
            nonce: null,
            error: err.message || 'You do not have permission to access this account.',
            nonceMissingForSession: false,
          });
          return;
        }
        // Network/5xx or unexpected: retryable error state, do not falsely clear session.
        nonceRef.current = null;
        nonceRefreshPromiseRef.current = null;
        setState({
          status: 'error',
          profile: null,
          nonce: null,
          error: err instanceof Error ? err.message : 'Could not restore session.',
          nonceMissingForSession: false,
        });
      }
    })();

    bootstrapPromiseRef.current = run;
    try {
      await run;
    } finally {
      if (bootstrapPromiseRef.current === run) {
        bootstrapPromiseRef.current = null;
      }
    }
  }, [clearSession, fetchFreshNonce]);

  useEffect(() => {
    if (bootstrappedRef.current) return;
    bootstrappedRef.current = true;
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(async (identifier: string, password: string, signal?: AbortSignal) => {
    setState((s) => ({ ...s, error: null }));
    const payload: LoginRequest = { identifier, password };
    const res = await api.post<LoginResponse>('/broker/auth/login', payload, { signal, nonce: null });
    const profile = res?.data?.profile ?? null;
    const nonce = res?.data?.rest_nonce ?? null;
    if (!profile) {
      throw new ApiError({ message: 'Login succeeded but profile was missing.', status: 500, code: 'nivas_invalid_login_response' });
    }
    if (!nonce) {
      throw new ApiError({ message: 'Login succeeded but a REST nonce was not returned.', status: 500, code: 'nivas_nonce_missing_in_login' });
    }
    nonceRef.current = nonce;
    nonceRefreshPromiseRef.current = null;
    setState({ status: 'authenticated', profile, nonce, error: null, nonceMissingForSession: false });
  }, []);

  const logout = useCallback(async () => {
    const nonce = nonceRef.current;
    if (!nonce) {
      // No in-memory nonce: cannot safely confirm server-side logout. Clear local state only if session is already gone.
      clearSession();
      throw new ApiError({ message: 'Your session has expired. Please sign in again.', status: 401, code: 'nivas_unauthorized' });
    }

    try {
      await api.post('/broker/auth/logout', undefined, { nonce });
      clearSession();
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        clearSession();
        throw new ApiError({ message: 'Your session has expired. Please sign in again.', status: 401, code: err.code });
      }
      if (err instanceof ApiError && err.status === 403 && isNonceError(err)) {
        // Bounded single refresh+retry for logout nonce failure.
        try {
          const fresh = await fetchFreshNonce();
          await api.post('/broker/auth/logout', undefined, { nonce: fresh });
          clearSession();
          return;
        } catch (retryErr) {
          if (retryErr instanceof ApiError && retryErr.status === 401) {
            clearSession();
            throw new ApiError({ message: 'Your session has expired. Please sign in again.', status: 401, code: retryErr.code });
          }
          throw new ApiError({
            message: retryErr instanceof ApiError ? (retryErr.message || 'Logout was not completed.') : 'Logout was not completed.',
            status: retryErr instanceof ApiError ? retryErr.status : 0,
            code: retryErr instanceof ApiError ? retryErr.code : 'nivas_logout_failed',
          });
        }
      }
      if (err instanceof ApiError && err.status === 403) {
        // Capability/authorization failure - do not claim logout success.
        throw new ApiError({ message: err.message || 'Logout was not completed due to an authorization error.', status: 403, code: err.code });
      }
      throw err;
    }
  }, [clearSession, fetchFreshNonce]);

  const clearAuthError = useCallback(() => {
    setState((s) => ({ ...s, error: null }));
  }, []);

  const clearLocalSession = useCallback((error: string | null = null) => {
    clearSession(error);
  }, [clearSession]);

  const value = useMemo(
    () => ({ ...state, login, logout, refreshSession, clearAuthError, clearLocalSession }),
    [state, login, logout, refreshSession, clearAuthError, clearLocalSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
