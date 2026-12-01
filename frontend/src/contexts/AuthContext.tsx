import { useQueryClient } from "@tanstack/react-query";
import type { Session } from "@supabase/supabase-js";
import * as React from "react";
import { supabase } from "@/lib/supabase";
import { api } from "@/services/api";
import type { Profile } from "@/types";

interface AuthState {
  session: Session | null; profile: Profile | null; loading: boolean; isAdmin: boolean;
  refreshProfile: () => Promise<void>; signOut: () => Promise<void>;
}
const Ctx = React.createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = React.useState<Session | null>(null);
  const [profile, setProfile] = React.useState<Profile | null>(null);
  const [loading, setLoading] = React.useState(true);

  const loadProfile = React.useCallback(async () => {
    try { setProfile(await api.get<Profile>("/auth/me")); } catch { setProfile(null); }
  }, []);

  React.useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await loadProfile();
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "SIGNED_OUT") { setProfile(null); qc.clear(); }
      // Defer to avoid calling Supabase inside its own auth callback
      if (event === "SIGNED_IN" && s) setTimeout(loadProfile, 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile, qc]);

  const value: AuthState = {
    session, profile, loading, isAdmin: profile?.role === "admin",
    refreshProfile: loadProfile,
    signOut: async () => { await supabase.auth.signOut(); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = React.useContext(Ctx);
  if (!c) throw new Error("useAuth must be used within AuthProvider");
  return c;
}
