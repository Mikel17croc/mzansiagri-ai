import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form";
import { supabase } from "@/lib/supabase";
import { AuthShell } from "./AuthShell";

const schema = z.object({ email: z.string().trim().email("Enter a valid email address") });

export default function ForgotPassword() {
  const [sent, setSent] = React.useState(false);
  const [err, setErr] = React.useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }: z.infer<typeof schema>) => {
    setErr(undefined);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
    if (error && error.status !== 400) { setErr("We couldn't send the email right now. Please try again."); return; }
    setSent(true); // same message whether or not the account exists
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send a reset link."
      footer={<Link className="font-semibold text-forest underline" to="/login">Back to login</Link>}>
      {sent ? (
        <p role="status" className="rounded-lg bg-field-50 p-4 text-sm text-forest">If an account exists for that email, a reset link is on its way. It can take a few minutes.</p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {err && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{err}</p>}
          <Field label="Email" htmlFor="email" error={errors.email?.message}><Input id="email" type="email" autoComplete="email" {...register("email")} /></Field>
          <Button type="submit" className="w-full" loading={isSubmitting}>Send reset link</Button>
        </form>
      )}
    </AuthShell>
  );
}
