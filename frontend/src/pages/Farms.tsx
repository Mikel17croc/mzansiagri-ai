import { zodResolver } from "@hookform/resolvers/zod";
import { MapPin, Pencil, Plus, Ruler, Tractor, Trash2 } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Badge, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Spinner } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import { PROVINCES, type Farm } from "@/types";

const schema = z.object({
  name: z.string().trim().min(1, "Farm name is required").max(150),
  province: z.enum(PROVINCES, { message: "Select a province" }),
  municipality: z.string().max(150).optional(),
  location: z.string().max(300).optional(),
  size_hectares: z.string().optional().refine((v) => !v || (!isNaN(Number(v)) && Number(v) >= 0), "Enter a valid size"),
  description: z.string().max(2000).optional(),
  goats: z.boolean(), cattle: z.boolean(), sheep: z.boolean(),
});
type F = z.infer<typeof schema>;

function FarmForm({ farm, onDone }: { farm?: Farm; onDone: () => void }) {
  const cats = farm?.livestock_categories ?? ["goats"];
  const { register, handleSubmit, formState: { errors } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: farm?.name ?? "", province: (farm?.province as F["province"]) ?? undefined, municipality: farm?.municipality ?? "", location: farm?.location ?? "",
      size_hectares: farm?.size_hectares ?? "", description: farm?.description ?? "",
      goats: cats.includes("goats"), cattle: cats.includes("cattle"), sheep: cats.includes("sheep"),
    },
  });
  const save = useSave((v: F) => {
    const body = {
      name: v.name, province: v.province, municipality: v.municipality || null, location: v.location || null,
      size_hectares: v.size_hectares ? v.size_hectares : null, description: v.description || null,
      livestock_categories: [v.goats && "goats", v.cattle && "cattle", v.sheep && "sheep"].filter(Boolean),
    };
    return farm ? api.patch(`/farms/${farm.id}`, body) : api.post("/farms", body);
  }, { invalidate: ["farms"], success: farm ? "Farm updated" : "Farm created", onDone });

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
      <Field label="Farm name" htmlFor="name" error={errors.name?.message}><Input id="name" {...register("name")} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Province" htmlFor="province" error={errors.province?.message}>
          <Select id="province" defaultValue="" {...register("province")}><option value="" disabled>Select…</option>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</Select>
        </Field>
        <Field label="Municipality" htmlFor="municipality"><Input id="municipality" {...register("municipality")} /></Field>
      </div>
      <Field label="Address or general location" htmlFor="location"><Input id="location" {...register("location")} /></Field>
      <Field label="Farm size (hectares)" htmlFor="size" error={errors.size_hectares?.message}><Input id="size" inputMode="decimal" {...register("size_hectares")} /></Field>
      <Field label="Description" htmlFor="desc"><Textarea id="desc" {...register("description")} /></Field>
      <fieldset><legend className="mb-2 text-sm font-medium">Livestock categories</legend>
        <div className="flex flex-wrap gap-4">{(["goats", "cattle", "sheep"] as const).map((c) => (
          <label key={c} className="flex min-h-[44px] items-center gap-2 text-sm capitalize"><input type="checkbox" className="h-4 w-4 accent-forest" {...register(c)} />{c}</label>))}</div>
      </fieldset>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>{farm ? "Save changes" : "Create farm"}</Button></div>
    </form>
  );
}

export default function Farms() {
  const { farms, loading, error } = useFarms();
  const [sp, setSp] = useSearchParams();
  const [editing, setEditing] = React.useState<Farm | "new" | null>(sp.get("new") ? "new" : null);
  const [deleting, setDeleting] = React.useState<Farm | null>(null);
  const del = useSave((id: string) => api.del(`/farms/${id}`), { invalidate: ["farms", "livestock", "dashboard", "finance", "breeding", "health"], success: "Farm deleted", onDone: () => setDeleting(null) });
  const close = () => { setEditing(null); sp.delete("new"); setSp(sp, { replace: true }); };

  if (loading) return <Spinner />;
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <PageHeader title="Farms" subtitle="Manage your farms and their details." actions={<Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add farm</Button>} />
      {farms.length === 0 ? (
        <EmptyState icon={Tractor} title="No farms yet" text="Add your first farm to start recording livestock." action={<Button onClick={() => setEditing("new")}>Add farm</Button>} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">{farms.map((f) => (
          <Card key={f.id} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div><h2 className="text-lg font-bold">{f.name}</h2>
                <p className="mt-1 flex items-center gap-1 text-sm text-gray-600"><MapPin className="h-4 w-4" aria-hidden />{[f.municipality, f.province].filter(Boolean).join(", ")}</p></div>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" aria-label={`Edit ${f.name}`} onClick={() => setEditing(f)}><Pencil className="h-4 w-4" /></Button>
                <Button variant="ghost" size="sm" aria-label={`Delete ${f.name}`} onClick={() => setDeleting(f)}><Trash2 className="h-4 w-4 text-red-600" /></Button>
              </div>
            </div>
            {f.location && <p className="mt-2 text-sm text-gray-600">{f.location}</p>}
            {f.size_hectares && <p className="mt-2 flex items-center gap-1 text-sm"><Ruler className="h-4 w-4" aria-hidden />{Number(f.size_hectares).toLocaleString("en-ZA")} ha</p>}
            {f.description && <p className="mt-2 text-sm text-gray-700">{f.description}</p>}
            <div className="mt-3 flex flex-wrap gap-2">{f.livestock_categories.map((c) => <Badge key={c} tone="green">{c}</Badge>)}</div>
          </Card>))}</div>
      )}
      <Modal open={editing !== null} onOpenChange={(o) => !o && close()} title={editing === "new" ? "Add farm" : "Edit farm"}>
        {editing !== null && <FarmForm farm={editing === "new" ? undefined : editing} onDone={close} />}
      </Modal>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete this farm?" confirmLabel="Delete farm" loading={del.isPending}
        text={`"${deleting?.name}" and ALL its animals, breeding, health and financial records will be permanently deleted. This cannot be undone.`} onConfirm={() => deleting && del.mutate(deleting.id)} />
    </>
  );
}
