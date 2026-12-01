import { Navigate, Outlet, useLocation } from "react-router-dom";
import { Spinner } from "@/components/ui/feedback";
import { useAuth } from "@/contexts/AuthContext";

export function RequireAuth() {
  const { session, profile, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner label="Loading your account…" />;
  if (!session) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!profile) return <Spinner label="Loading your account…" />;
  return <Outlet />;
}

export function RequireAdmin() {
  const { isAdmin } = useAuth();
  // UX guard only: the backend and database enforce admin permissions independently.
  return isAdmin ? <Outlet /> : <Navigate to="/app" replace />;
}

export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const { session, loading } = useAuth();
  if (loading) return <Spinner />;
  return session ? <Navigate to="/app" replace /> : <>{children}</>;
}
