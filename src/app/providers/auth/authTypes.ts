import type { BrokerProfile } from '../../../api/types';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

export type AuthState = {
  status: AuthStatus;
  profile: BrokerProfile | null;
  nonce: string | null;
  error: string | null;
  nonceMissingForSession: boolean;
};

export type AuthContextValue = AuthState & {
  login: (identifier: string, password: string, signal?: AbortSignal) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  clearAuthError: () => void;
  clearLocalSession: (error?: string | null) => void;
};
