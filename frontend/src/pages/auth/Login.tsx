import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { supabase } from "@/lib/supabase";
import { loginSchema } from "@/utils/validation";
import { AuthShell } from "./AuthShell";

type F = z.infer<typeof loginSchema>;

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [err, setErr] = React.useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<F>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (v: F) => {
    setErr(undefined);
    const { error } = await supabase.auth.signInWithPassword(v);
    if (error) {
      setErr(/confirm/i.test(error.message) ? "Please confirm your email address first. Check your inbox." : "Incorrect email or password.");
      return;
    }
    nav(loc.state?.from ?? "/app", { replace: true });
  };

  return (
    <AuthShell title="Welcome back" subtitle="Log in to manage your farm."
      footer={<>New to MzansiAgri AI? <Link className="font-semibold text-forest underline" to="/register">Create an account</Link></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Field label="Email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register("email")} /></Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}><Input id="password" type="password" autoComplete="current-password" {...register("password")} /></Field>
        <div className="text-right text-sm"><Link className="font-medium text-forest underline" to="/forgot-password">Forgot password?</Link></div>
        <Button type="submit" className="w-full" loading={isSubmitting}>Log in</Button>
      </form>
    </AuthShell>
  );
}
