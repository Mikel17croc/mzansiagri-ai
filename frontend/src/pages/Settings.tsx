import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/form";
import { PageHeader } from "@/components/ui/feedback";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/contexts/AuthContext";
import { useSave } from "@/hooks/useApi";
import { supabase } from "@/lib/supabase";
import { api } from "@/services/api";
import { passwordSchema, phoneSchema } from "@/utils/validation";

const profileSchema = z.object({ full_name: z.string().trim().min(2, "Enter your full name").max(120), phone: phoneSchema });
const pwSchema = z.object({ password: passwordSchema, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

export default function Settings() {
  const { profile, refreshProfile } = useAuth();
  const toast = useToast();
  const p = useForm<z.infer<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: { full_name: profile?.full_name ?? "", phone: profile?.phone ?? "" } });
  const save = useSave((v: z.infer<typeof profileSchema>) => api.patch("/auth/me", { full_name: v.full_name, phone: v.phone || null }), { invalidate: [], success: "Profile updated", onDone: () => refreshProfile() });
  const pw = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });
  const changePw = async (v: z.infer<typeof pwSchema>) => {
    const { error } = await supabase.auth.updateUser({ password: v.password });
    if (error) toast.error(error.message); else { toast.success("Password changed"); pw.reset(); }
  };
  return (
    <>
      <PageHeader title="Settings" subtitle="Your profile and account security." />
      <div className="grid max-w-3xl gap-6">
        <Card><CardHeader><CardTitle>Profile</CardTitle></CardHeader><CardBody>
          <form onSubmit={p.handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
            <Field label="Email" htmlFor="email" hint="Your email is managed by sign-in and can't be changed here."><Input id="email" value={profile?.email ?? ""} disabled readOnly /></Field>
            <Field label="Full name" htmlFor="name" error={p.formState.errors.full_name?.message}><Input id="name" {...p.register("full_name")} /></Field>
            <Field label="Phone number" htmlFor="phone" error={p.formState.errors.phone?.message}><Input id="phone" type="tel" {...p.register("phone")} /></Field>
            <div className="flex items-center justify-between"><span className="text-sm text-gray-500">Account type: <strong className="capitalize text-charcoal">{profile?.role}</strong></span><Button type="submit" loading={save.isPending}>Save profile</Button></div>
          </form></CardBody></Card>
        <Card><CardHeader><CardTitle>Change password</CardTitle></CardHeader><CardBody>
          <form onSubmit={pw.handleSubmit(changePw)} className="space-y-4" noValidate>
            <Field label="New password" htmlFor="npw" error={pw.formState.errors.password?.message}><Input id="npw" type="password" autoComplete="new-password" {...pw.register("password")} /></Field>
            <Field label="Confirm new password" htmlFor="cpw" error={pw.formState.errors.confirm?.message}><Input id="cpw" type="password" autoComplete="new-password" {...pw.register("confirm")} /></Field>
            <div className="flex justify-end"><Button type="submit" loading={pw.formState.isSubmitting}>Update password</Button></div>
          </form></CardBody></Card>
      </div>
    </>
  );
}
