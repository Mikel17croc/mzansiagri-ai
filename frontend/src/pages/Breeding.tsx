import { zodResolver } from "@hookform/resolvers/zod";
import { Baby, CalendarDays, Plus, Users } from "lucide-react";
import * as React from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { addDays, format, parseISO } from "date-fns";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { useAnimals } from "@/hooks/useAnimals";
import { usePage, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import type { BreedingRecord } from "@/types";
import { formatDate, titleCase, todayISO } from "@/utils/format";

const GESTATION_DAYS = 150;
const mateSchema = z.object({
  farm_id: z.string().min(1), female_id: z.string().min(1, "Select the doe"), male_id: z.string().min(1, "Select the buck"),
  mating_date: z.string().min(1, "Enter the mating date").refine((v) => v <= todayISO(), "Mating date can't be in the future"), notes: z.string().max(2000).optional(),
});
type MF = z.infer<typeof mateSchema>;

function MatingForm({ onDone }: { onDone: () => void }) {
  const { farms, farmId } = useFarms();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<MF>({
    resolver: zodResolver(mateSchema), defaultValues: { farm_id: farmId ?? farms[0]?.id ?? "", mating_date: todayISO() } });
  const fid = watch("farm_id"); const date = watch("mating_date");
  const animals = useAnimals(fid, "active");
  const does = animals.list.filter((a) => a.sex === "female"); const bucks = animals.list.filter((a) => a.sex === "male");
  const save = useSave((v: MF) => api.post("/breeding", { ...v, notes: v.notes || null }), { invalidate: ["breeding", "dashboard"], success: "Mating recorded", onDone });
  const est = date ? format(addDays(parseISO(date), GESTATION_DAYS), "d MMM yyyy") : null;

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
      {farms.length > 1 && <Field label="Farm" htmlFor="farm"><Select id="farm" {...register("farm_id", { onChange: () => { setValue("female_id", ""); setValue("male_id", ""); } })}>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>}
      <Field label="Female (doe)" htmlFor="female" error={errors.female_id?.message}><Select id="female" defaultValue="" {...register("female_id")}><option value="" disabled>Select…</option>{does.map((a) => <option key={a.id} value={a.id}>{animals.label(a.id)}</option>)}</Select></Field>
      <Field label="Male (buck)" htmlFor="male" error={errors.male_id?.message}><Select id="male" defaultValue="" {...register("male_id")}><option value="" disabled>Select…</option>{bucks.map((a) => <option key={a.id} value={a.id}>{animals.label(a.id)}</option>)}</Select></Field>
      <Field label="Mating date" htmlFor="date" error={errors.mating_date?.message}><Input id="date" type="date" max={todayISO()} {...register("mating_date")} /></Field>
      {est && <p className="rounded-lg bg-gold-50 p-3 text-sm text-gold-600">Estimated kidding date: <strong>~{est}</strong>. This is an estimate based on a gestation of about {GESTATION_DAYS} days; actual dates vary by a few days.</p>}
      <Field label="Notes" htmlFor="notes"><Textarea id="notes" {...register("notes")} /></Field>
      {!animals.isLoading && (!does.length || !bucks.length) && <p className="text-sm text-red-600">You need at least one active doe and one active buck on this farm to record a mating.</p>}
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>Record mating</Button></div>
    </form>
  );
}

const kidSchema = z.object({
  birth_date: z.string().min(1, "Enter the birth date").refine((v) => v <= todayISO(), "Birth date can't be in the future"),
  complications: z.string().max(2000).optional(),
  kids: z.array(z.object({ tag_id: z.string().trim().min(1, "Tag required"), name: z.string().optional(), sex: z.enum(["female", "male"]), birth_weight_kg: z.string().optional(), survived: z.boolean() })).max(8),
});
type KF = z.infer<typeof kidSchema>;

function KiddingForm({ rec, onDone }: { rec: BreedingRecord; onDone: () => void }) {
  const { register, control, handleSubmit, formState: { errors } } = useForm<KF>({ resolver: zodResolver(kidSchema), defaultValues: { birth_date: todayISO(), kids: [{ tag_id: "", sex: "female", survived: true }] } });
  const { fields, append, remove } = useFieldArray({ control, name: "kids" });
  const save = useSave((v: KF) => api.post(`/breeding/${rec.id}/kidding`, {
    birth_date: v.birth_date, complications: v.complications || null,
    kids: v.kids.map((k) => ({ ...k, name: k.name || null, birth_weight_kg: k.birth_weight_kg || null })),
  }), { invalidate: ["breeding", "livestock", "dashboard"], success: "Birth recorded and kids registered", onDone });
  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
      <Field label="Birth date" htmlFor="bd" error={errors.birth_date?.message}><Input id="bd" type="date" min={rec.mating_date} max={todayISO()} {...register("birth_date")} /></Field>
      <div className="space-y-3">{fields.map((f, i) => (
        <div key={f.id} className="rounded-lg border border-gray-200 p-3">
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-semibold">Kid {i + 1}</p>{fields.length > 1 && <button type="button" className="text-sm text-red-600 underline" onClick={() => remove(i)}>Remove</button>}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tag ID" htmlFor={`t${i}`} error={errors.kids?.[i]?.tag_id?.message}><Input id={`t${i}`} {...register(`kids.${i}.tag_id`)} /></Field>
            <Field label="Name" htmlFor={`n${i}`}><Input id={`n${i}`} {...register(`kids.${i}.name`)} /></Field>
            <Field label="Sex" htmlFor={`s${i}`}><Select id={`s${i}`} {...register(`kids.${i}.sex`)}><option value="female">Female</option><option value="male">Male</option></Select></Field>
            <Field label="Birth weight (kg)" htmlFor={`w${i}`}><Input id={`w${i}`} inputMode="decimal" {...register(`kids.${i}.birth_weight_kg`)} /></Field>
          </div>
          <label className="mt-2 flex min-h-[44px] items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-forest" {...register(`kids.${i}.survived`)} />Survived</label>
        </div>))}</div>
      {fields.length < 8 && <Button type="button" variant="outline" size="sm" onClick={() => append({ tag_id: "", sex: "female", survived: true })}><Plus className="h-4 w-4" />Add another kid</Button>}
      <Field label="Complications (if any)" htmlFor="comp"><Textarea id="comp" {...register("complications")} /></Field>
      <p className="text-xs text-gray-500">Kids are registered as animals linked to their dam and sire.</p>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>Save birth</Button></div>
    </form>
  );
}

const tone = { pending: "gray", pregnant: "gold", kidded: "green", not_pregnant: "blue", aborted: "red", lost: "red" } as const;

export default function Breeding() {
  const { farmId, farms } = useFarms();
  const [page, setPage] = React.useState(1); const [outcome, setOutcome] = React.useState("");
  const [mating, setMating] = React.useState(false); const [kidding, setKidding] = React.useState<BreedingRecord | null>(null);
  const q = usePage<BreedingRecord>("breeding", "/breeding", { farm_id: farmId, outcome, page, page_size: 20 });
  const animals = useAnimals(farmId);
  const confirmPreg = useSave((r: BreedingRecord) => api.patch(`/breeding/${r.id}`, { pregnancy_confirmed: true, pregnancy_confirmed_date: todayISO() }), { invalidate: ["breeding", "dashboard"], success: "Pregnancy confirmed" });
  const setOut = useSave(({ r, outcome }: { r: BreedingRecord; outcome: string }) => api.patch(`/breeding/${r.id}`, { outcome }), { invalidate: ["breeding", "dashboard"], success: "Outcome updated" });

  return (
    <>
      <PageHeader title="Breeding" subtitle="Matings, pregnancies and births. Kidding dates are estimates." actions={<>
        <Button asChild variant="outline"><Link to="/app/breeding/calendar"><CalendarDays className="h-4 w-4" />Calendar</Link></Button>
        {farms.length > 0 && <Button onClick={() => setMating(true)}><Plus className="h-4 w-4" />Record mating</Button>}</>} />
      <div className="mb-4 max-w-xs"><Select aria-label="Filter by outcome" value={outcome} onChange={(e) => { setOutcome(e.target.value); setPage(1); }}>
        <option value="">All outcomes</option>{Object.keys(tone).map((o) => <option key={o} value={o}>{titleCase(o)}</option>)}</Select></div>

      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data!.items.length === 0 ? (
        <EmptyState icon={Users} title="No breeding records" text={farms.length ? "Record your first mating to track pregnancy and expected kidding." : "Add a farm and animals first."}
          action={farms.length ? <Button onClick={() => setMating(true)}>Record mating</Button> : undefined} />
      ) : (
        <>
          <div className="grid gap-3">{q.data!.items.map((r) => (
            <Card key={r.id} className="p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold">{animals.label(r.female_id)} <span className="font-normal text-gray-500">×</span> {animals.label(r.male_id)}</p>
                  <p className="text-sm text-gray-600">Mated {formatDate(r.mating_date)}{r.actual_birth_date ? ` · Kidded ${formatDate(r.actual_birth_date)} (${r.kids_born ?? 0} kids)` : ` · Expected ~${formatDate(r.expected_kidding_date)} (estimate)`}</p>
                  {r.complications && <p className="mt-1 text-sm text-red-700">Complications: {r.complications}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={tone[r.outcome as keyof typeof tone] ?? "gray"}>{titleCase(r.outcome)}</Badge>
                  {r.outcome !== "kidded" && !r.pregnancy_confirmed && <Button size="sm" variant="outline" loading={confirmPreg.isPending} onClick={() => confirmPreg.mutate(r)}>Confirm pregnancy</Button>}
                  {r.outcome !== "kidded" && <Button size="sm" onClick={() => setKidding(r)}><Baby className="h-4 w-4" />Record birth</Button>}
                  {r.outcome !== "kidded" && r.outcome !== "not_pregnant" && <Button size="sm" variant="ghost" onClick={() => setOut.mutate({ r, outcome: "not_pregnant" })}>Not pregnant</Button>}
                </div>
              </div>
            </Card>))}</div>
          <Pagination page={page} pageSize={20} total={q.data!.total} onChange={setPage} />
        </>)}

      <Modal open={mating} onOpenChange={setMating} title="Record mating"><MatingForm onDone={() => setMating(false)} /></Modal>
      <Modal open={!!kidding} onOpenChange={(o) => !o && setKidding(null)} title="Record birth">{kidding && <KiddingForm rec={kidding} onDone={() => setKidding(null)} />}</Modal>
    </>
  );
}
