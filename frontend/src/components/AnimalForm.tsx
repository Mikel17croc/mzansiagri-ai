import { zodResolver } from "@hookform/resolvers/zod";
import * as React from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AnimalPhoto, uploadAnimalPhoto } from "@/components/AnimalPhoto";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { useFarms } from "@/contexts/FarmContext";
import { usePage, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import { BREEDS, type Animal } from "@/types";
import { titleCase, todayISO } from "@/utils/format";

const schema = z.object({
  farm_id: z.string().min(1, "Select a farm"),
  tag_id: z.string().trim().min(1, "Animal ID is required").max(50),
  name: z.string().max(100).optional(),
  breed: z.enum(BREEDS),
  sex: z.enum(["female", "male"], { message: "Select the sex" }),
  date_of_birth: z.string().optional().refine((v) => !v || v <= todayISO(), "Birth date can't be in the future"),
  acquisition_date: z.string().optional(),
  acquisition_source: z.string().max(200).optional(),
  current_weight_kg: z.string().optional().refine((v) => !v || (Number(v) > 0 && Number(v) <= 2000), "Enter a weight between 0 and 2000 kg"),
  description: z.string().max(1000).optional(),
  mother_id: z.string().optional(), father_id: z.string().optional(),
  ownership_status: z.enum(["owned", "leased", "shared"]),
  status: z.enum(["active", "sold", "deceased", "archived"]),
  notes: z.string().max(4000).optional(),
}).refine((d) => !d.date_of_birth || !d.acquisition_date || d.acquisition_date >= d.date_of_birth, { path: ["acquisition_date"], message: "Can't be before the birth date" });
type F = z.infer<typeof schema>;

export function AnimalForm({ animal, onDone }: { animal?: Animal; onDone: (a: Animal) => void }) {
  const { farms, farmId } = useFarms();
  const toast = useToast();
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const { register, handleSubmit, watch, setError, formState: { errors } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: {
      farm_id: animal?.farm_id ?? farmId ?? farms[0]?.id ?? "", tag_id: animal?.tag_id ?? "", name: animal?.name ?? "",
      breed: (animal?.breed as F["breed"]) ?? "Boer Goat", sex: animal?.sex, date_of_birth: animal?.date_of_birth ?? "",
      acquisition_date: animal?.acquisition_date ?? "", acquisition_source: animal?.acquisition_source ?? "",
      current_weight_kg: animal?.current_weight_kg ?? "", description: animal?.description ?? "",
      mother_id: animal?.mother_id ?? "", father_id: animal?.father_id ?? "", ownership_status: (animal?.ownership_status as F["ownership_status"]) ?? "owned",
      status: animal?.status ?? "active", notes: animal?.notes ?? "",
    },
  });
  const fid = watch("farm_id");
  const dams = usePage<Animal>("livestock", "/livestock", { farm_id: fid, sex: "female", page_size: 100, sort: "tag_id" });
  const sires = usePage<Animal>("livestock", "/livestock", { farm_id: fid, sex: "male", page_size: 100, sort: "tag_id" });

  const save = useSave(async (v: F) => {
    let photo_url = animal?.photo_url ?? null;
    if (photoFile) photo_url = await uploadAnimalPhoto(v.farm_id, photoFile);
    const body = {
      ...v, name: v.name || null, date_of_birth: v.date_of_birth || null, acquisition_date: v.acquisition_date || null,
      acquisition_source: v.acquisition_source || null, current_weight_kg: v.current_weight_kg || null, description: v.description || null,
      mother_id: v.mother_id || null, father_id: v.father_id || null, notes: v.notes || null, photo_url,
    };
    if (animal) { const { farm_id: _f, ...rest } = body; return api.patch<Animal>(`/livestock/${animal.id}`, rest); }
    return api.post<Animal>("/livestock", body);
  }, {
    invalidate: ["livestock", "dashboard", "animal-history"], success: animal ? "Animal updated" : "Animal added", onDone,
  });

  React.useEffect(() => {
    if (save.error && /already exists/i.test(save.error.message)) setError("tag_id", { message: "This animal ID is already used on this farm" });
  }, [save.error, setError]);

  const exclude = (list?: Animal[]) => (list ?? []).filter((a) => a.id !== animal?.id);

  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {!animal && farms.length > 1 && (
          <Field label="Farm" htmlFor="farm_id" error={errors.farm_id?.message} className="sm:col-span-2">
            <Select id="farm_id" {...register("farm_id")}>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>)}
        <Field label="Animal ID / tag number" htmlFor="tag_id" error={errors.tag_id?.message}><Input id="tag_id" {...register("tag_id")} /></Field>
        <Field label="Name" htmlFor="name"><Input id="name" {...register("name")} /></Field>
        <Field label="Breed" htmlFor="breed"><Select id="breed" {...register("breed")}>{BREEDS.map((b) => <option key={b}>{b}</option>)}</Select></Field>
        <Field label="Sex" htmlFor="sex" error={errors.sex?.message}><Select id="sex" defaultValue="" {...register("sex")}><option value="" disabled>Select…</option><option value="female">Female</option><option value="male">Male</option></Select></Field>
        <Field label="Date of birth" htmlFor="dob" error={errors.date_of_birth?.message}><Input id="dob" type="date" max={todayISO()} {...register("date_of_birth")} /></Field>
        <Field label="Current weight (kg)" htmlFor="weight" error={errors.current_weight_kg?.message}><Input id="weight" inputMode="decimal" {...register("current_weight_kg")} /></Field>
        <Field label="Acquisition date" htmlFor="acq" error={errors.acquisition_date?.message}><Input id="acq" type="date" {...register("acquisition_date")} /></Field>
        <Field label="Acquisition source" htmlFor="src" hint="Born on farm, auction, breeder…"><Input id="src" {...register("acquisition_source")} /></Field>
        <Field label="Mother (dam)" htmlFor="mother"><Select id="mother" {...register("mother_id")}><option value="">Unknown</option>{exclude(dams.data?.items).map((a) => <option key={a.id} value={a.id}>{a.tag_id}{a.name ? ` · ${a.name}` : ""}</option>)}</Select></Field>
        <Field label="Father (sire)" htmlFor="father"><Select id="father" {...register("father_id")}><option value="">Unknown</option>{exclude(sires.data?.items).map((a) => <option key={a.id} value={a.id}>{a.tag_id}{a.name ? ` · ${a.name}` : ""}</option>)}</Select></Field>
        <Field label="Ownership" htmlFor="own"><Select id="own" {...register("ownership_status")}>{["owned", "leased", "shared"].map((o) => <option key={o} value={o}>{titleCase(o)}</option>)}</Select></Field>
        <Field label="Status" htmlFor="status"><Select id="status" {...register("status")}>{["active", "sold", "deceased", "archived"].map((o) => <option key={o} value={o}>{titleCase(o)}</option>)}</Select></Field>
      </div>
      <Field label="Colour / physical description" htmlFor="desc"><Input id="desc" {...register("description")} /></Field>
      <Field label="Notes" htmlFor="notes"><Textarea id="notes" {...register("notes")} /></Field>
      <div className="flex items-center gap-4">
        <AnimalPhoto path={animal?.photo_url ?? null} className="h-20 w-20" />
        <Field label="Photograph" htmlFor="photo" hint="JPG, PNG or WebP, up to 5 MB" className="flex-1">
          <Input id="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            if (f && (f.size > 5 * 1024 * 1024)) { toast.error("Photo must be smaller than 5 MB."); e.target.value = ""; return; }
            setPhotoFile(f);
          }} /></Field>
      </div>
      <div className="flex justify-end gap-2"><Button type="submit" loading={save.isPending}>{animal ? "Save changes" : "Add animal"}</Button></div>
    </form>
  );
}
