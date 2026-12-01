import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { supabase } from "@/lib/supabase";
import { registerSchema } from "@/utils/validation";
import { AuthShell } from "./AuthShell";

type F = z.infer<typeof registerSchema>;

export default function Register() {
  const nav = useNavigate();
  const [err, setErr] = React.useState<string>();
  const [checkEmail, setCheckEmail] = React.useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(registerSchema) });

  const onSubmit = async (v: F) => {
    setErr(undefined);
    // Role is never sent: the database trigger always creates new accounts as "farmer".
    const { data, error } = await supabase.auth.signUp({
      email: v.email, password: v.password,
      options: { data: { full_name: v.full_name, phone: v.phone || null, farm_name: v.farm_name || null }, emailRedirectTo: `${window.location.origin}/login` },
    });
    if (error) { setErr(error.message.includes("registered") ? "An account with this email already exists." : error.message); return; }
    if (data.session) nav("/app", { replace: true }); else setCheckEmail(true);
  };

  if (checkEmail) return (
    <AuthShell title="Check your email" subtitle="We've sent you a confirmation link. Open it, then log in.">
      <Button asChild className="w-full"><Link to="/login">Go to login</Link></Button>
    </AuthShell>
  );

  return (
    <AuthShell title="Create your account" subtitle="Free to start. No credit card needed."
      footer={<>Already have an account? <Link className="font-semibold text-forest underline" to="/login">Log in</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Field label="Full name" htmlFor="full_name" error={errors.full_name?.message}><Input id="full_name" autoComplete="name" {...register("full_name")} /></Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register("email")} /></Field>
        <Field label="Phone number" htmlFor="phone" error={errors.phone?.message} hint="Optional. e.g. 082 123 4567"><Input id="phone" type="tel" autoComplete="tel" {...register("phone")} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters with a letter and a number"><Input id="password" type="password" autoComplete="new-password" {...register("password")} /></Field>
        <Field label="Farm name" htmlFor="farm_name" error={errors.farm_name?.message} hint="Optional. You can add farms later."><Input id="farm_name" {...register("farm_name")} /></Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthShell>
  );
}
