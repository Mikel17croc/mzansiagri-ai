import { createClient } from "@supabase/supabase-js";

// Only the PUBLIC anon key is used in the browser. Data access is protected by RLS + the backend.
const url = import.meta.env.VITE_SUPABASE_URL ?? "http://localhost:54321";
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "missing-anon-key";
export const supabase = createClient(url, anon, { auth: { persistSession: true, autoRefreshToken: true } });
