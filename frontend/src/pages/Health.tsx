import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2, HeartPulse, Plus } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { useAnimals } from "@/hooks/useAnimals";
import { usePage, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import { HEALTH_TYPES, type HealthRecord } from "@/types";
import { formatDate, titleCase, todayISO } from "@/utils/format";

const schema = z.object({
  farm_id: z.string().min(1), livestock_id: z.string().min(1, "Select an animal"), record_type: z.enum(HEALTH_TYPES),
  title: z.string().trim().min(1, "Enter a short title").max(200), symptoms: z.string().max(2000).optional(),
  medication: z.string().max(200).optional(), dosage: z.string().max(200).optional(),
  record_date: z.string().min(1, "Enter the date"), follow_up_date: z.string().optional(),
  needs_attention: z.boolean(), vet_name: z.string().max(150).optional(), vet_notes: z.string().max(4000).optional(),
}).refine((d) => !d.follow_up_date || d.follow_up_date >= d.record_date, { path: ["follow_up_date"], message: "Follow-up can't be before the record date" });
type F = z.infer<typeof schema>;

function HealthForm({ presetAnimal, onDone }: { presetAnimal?: string; onDone: () => void }) {
  const { farms, farmId } = useFarms();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<F>({
    resolver: zodResolver(schema), defaultValues: { farm_id: farmId ?? farms[0]?.id ?? "", livestock_id: presetAnimal ?? "", record_type: "vaccination", record_date: todayISO(), needs_attention: false } });
  const fid = watch("farm_id"); const type = watch("record_type");
  const animals = useAnimals(fid, "active");
  const save = useSave((v: F) => api.post("/health", Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === "" ? null : x]))), { invalidate: ["health", "dashboard", "animal-history", "notifications"], success: "Health record saved", onDone });
  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
      {farms.length > 1 && <Field label="Farm" htmlFor="farm"><Select id="farm" {...register("farm_id", { onChange: () => setValue("livestock_id", "") })}>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>}
      <Field label="Animal" htmlFor="animal" error={errors.livestock_id?.message}><Select id="animal" {...register("livestock_id")}><option value="" disabled>Select…</option>{animals.list.map((a) => <option key={a.id} value={a.id}>{animals.label(a.id)}</option>)}</Select></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Type" htmlFor="type"><Select id="type" {...register("record_type")}>{HEALTH_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</Select></Field>
        <Field label="Date" htmlFor="rd" error={errors.record_date?.message}><Input id="rd" type="date" {...register("record_date")} /></Field>
      </div>
      <Field label="Title" htmlFor="title" error={errors.title?.message} hint="e.g. CDT booster, Wireworm dose, Limping on left foreleg"><Input id="title" {...register("title")} /></Field>
      {["disease", "treatment", "observation", "vet_visit"].includes(type) && <Field label="Symptoms / observations" htmlFor="sym"><Textarea id="sym" {...register("symptoms")} /></Field>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Medication / product" htmlFor="med"><Input id="med" {...register("medication")} /></Field>
        <Field label="Dosage (as given)" htmlFor="dose" hint="Record what was administered"><Input id="dose" {...register("dosage")} /></Field>
        <Field label="Follow-up date" htmlFor="fu" error={errors.follow_up_date?.message}><Input id="fu" type="date" {...register("follow_up_date")} /></Field>
        <Field label="Vet name" htmlFor="vet"><Input id="vet" {...register("vet_name")} /></Field>
      </div>
      <Field label="Veterinary notes" htmlFor="vn"><Textarea id="vn" {...register("vet_notes")} /></Field>
      <label className="flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest" {...register("needs_attention")} />Flag: this animal needs attention</label>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>Save record</Button></div>
    </form>
  );
}

export default function Health() {
  const { farmId, farms } = useFarms();
  const [sp] = useSearchParams();
  const animalFilter = sp.get("animal") ?? undefined;
  const [type, setType] = React.useState(""); const [attention, setAttention] = React.useState(""); const [resolved, setResolved] = React.useState("false");
  const [page, setPage] = React.useState(1); const [open, setOpen] = React.useState(false);
  const q = usePage<HealthRecord>("health", "/health", { farm_id: farmId, livestock_id: animalFilter, record_type: type, needs_attention: attention, resolved, page, page_size: 20 });
  const animals = useAnimals(farmId);
  const toggle = useSave((r: HealthRecord) => api.patch(`/health/${r.id}`, { resolved: !r.resolved }), { invalidate: ["health", "dashboard", "animal-history", "notifications"], success: "Record updated" });

  return (
    <>
      <PageHeader title="Animal health" subtitle="Vaccinations, deworming, treatments and vet visits." actions={farms.length > 0 && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add record</Button>} />
      <div role="note" className="mb-4 flex gap-2 rounded-lg border border-gold-100 bg-gold-50 p-3 text-sm text-gray-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" aria-hidden />
        <span>This is a record-keeping tool, not a diagnosis. Contact a qualified veterinarian promptly for serious, unclear or urgent symptoms.</span></div>
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Select aria-label="Type" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}><option value="">All types</option>{HEALTH_TYPES.map((t) => <option key={t} value={t}>{titleCase(t)}</option>)}</Select>
        <Select aria-label="Attention" value={attention} onChange={(e) => { setAttention(e.target.value); setPage(1); }}><option value="">All records</option><option value="true">Needs attention</option></Select>
        <Select aria-label="State" value={resolved} onChange={(e) => { setResolved(e.target.value); setPage(1); }}><option value="false">Open</option><option value="true">Resolved</option><option value="">Open and resolved</option></Select>
      </Card>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data!.items.length === 0 ? (
        <EmptyState icon={HeartPulse} title="No health records" text={farms.length ? "Record vaccinations, deworming and treatments to get follow-up reminders." : "Add a farm and animals first."} action={farms.length ? <Button onClick={() => setOpen(true)}>Add record</Button> : undefined} />
      ) : (
        <>
          <div className="grid gap-3">{q.data!.items.map((r) => {
            const overdue = !r.resolved && r.follow_up_date && r.follow_up_date < todayISO();
            return (
              <Card key={r.id} className="p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="font-semibold">{r.title} <span className="font-normal text-gray-500">· {animals.label(r.livestock_id)}</span></p>
                  <p className="text-sm text-gray-600">{formatDate(r.record_date)}{r.medication ? ` · ${r.medication}${r.dosage ? ` (${r.dosage})` : ""}` : ""}{r.vet_name ? ` · Vet: ${r.vet_name}` : ""}</p>
                  {r.symptoms && <p className="mt-1 text-sm text-gray-700">{r.symptoms}</p>}
                  <div className="mt-2 flex flex-wrap gap-2"><Badge tone="blue">{titleCase(r.record_type)}</Badge>
                    {r.needs_attention && !r.resolved && <Badge tone="red">Needs attention</Badge>}
                    {r.follow_up_date && !r.resolved && <Badge tone={overdue ? "red" : "gold"}>{overdue ? "Overdue: " : "Follow-up "}{formatDate(r.follow_up_date)}</Badge>}
                    {r.resolved && <Badge tone="green">Resolved</Badge>}</div></div>
                <Button size="sm" variant="outline" loading={toggle.isPending && toggle.variables?.id === r.id} onClick={() => toggle.mutate(r)}><CheckCircle2 className="h-4 w-4" />{r.resolved ? "Reopen" : "Mark resolved"}</Button>
              </div></Card>);
          })}</div>
          <Pagination page={page} pageSize={20} total={q.data!.total} onChange={setPage} />
        </>)}
      <Modal open={open} onOpenChange={setOpen} title="Add health record"><HealthForm presetAnimal={animalFilter} onDone={() => setOpen(false)} /></Modal>
    </>
  );
}
