import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../app/providers/auth/AuthContext';

type Props = {
  children: React.ReactNode;
  role?: 'broker' | 'admin';
};

export function RequireAuth({ children, role = 'broker' }: Props) {
  const { status, profile, error, refreshSession } = useAuth();
  const location = useLocation();

  if (status === 'loading') {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-4 py-10" aria-busy="true">
        <div className="rounded-md border border-border bg-surface-lowest px-4 py-3 text-body-md text-muted">
          Checking your session…
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="flex min-h-[40vh] items-center justify-center px-4 py-10">
        <div className="max-w-md rounded-md border border-border bg-surface-lowest px-4 py-4 text-body-md text-content">
          <p className="font-medium">Could not verify your session.</p>
          <p className="mt-2 text-muted">{error || 'Please try again.'}</p>
          <button
            type="button"
            onClick={() => void refreshSession()}
            className="mt-4 rounded border border-border bg-surface px-3 py-2 font-label text-label-md text-content hover:bg-surface-low"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  // Backend remains authoritative. Frontend only applies minimal gate to avoid obvious leakage.
  // Admin capability cannot be fully verified without a backend admin session endpoint (not in scope);
  // admin pages still depend on backend authorization for data/actions.
  if (role === 'admin') {
    const maybeRole = (profile as { role?: string } | null)?.role;
    if (maybeRole === 'broker') {
      return <Navigate to="/login" replace state={{ from: location.pathname }} />;
    }
    return <>{children}</>;
  }

  // Broker gate: authenticated broker session restored via /broker/me.
  if (status === 'authenticated' && !profile) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
