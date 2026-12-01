import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { Spinner } from "@/components/ui/feedback";
import { supabase } from "@/lib/supabase";
import { resetSchema } from "@/utils/validation";
import { AuthShell } from "./AuthShell";

type F = z.infer<typeof resetSchema>;

export default function ResetPassword() {
  const nav = useNavigate();
  const [ready, setReady] = React.useState<boolean | null>(null);
  const [err, setErr] = React.useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(resetSchema) });

  React.useEffect(() => {
    // The emailed link signs the user in with a short-lived recovery session.
    const { data: sub } = supabase.auth.onAuthStateChange((e) => { if (e === "PASSWORD_RECOVERY") setReady(true); });
    supabase.auth.getSession().then(({ data }) => setReady((r) => r ?? !!data.session));
    const t = setTimeout(() => setReady((r) => r ?? false), 3000);
    return () => { sub.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  const onSubmit = async (v: F) => {
    setErr(undefined);
    const { error } = await supabase.auth.updateUser({ password: v.password });
    if (error) { setErr(error.message); return; }
    await supabase.auth.signOut();
    nav("/login", { replace: true });
  };

  if (ready === null) return <Spinner />;
  if (!ready) return (
    <AuthShell title="Link expired" subtitle="This reset link is invalid or has expired.">
      <Button asChild className="w-full"><Link to="/forgot-password">Request a new link</Link></Button>
    </AuthShell>
  );
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Field label="New password" htmlFor="password" error={errors.password?.message}><Input id="password" type="password" autoComplete="new-password" {...register("password")} /></Field>
        <Field label="Confirm password" htmlFor="confirm" error={errors.confirm?.message}><Input id="confirm" type="password" autoComplete="new-password" {...register("confirm")} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Update password</Button>
      </form>
    </AuthShell>
  );
}
