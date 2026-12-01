import { Archive, ArrowLeft, Pencil, Trash2 } from "lucide-react";
import * as React from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AnimalForm } from "@/components/AnimalForm";
import { AnimalPhoto } from "@/components/AnimalPhoto";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, ConfirmDialog, ErrorState, Modal, Spinner } from "@/components/ui/feedback";
import { useGet, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import type { Animal, BreedingRecord, HealthRecord } from "@/types";
import { ageLabel, formatDate, titleCase } from "@/utils/format";

interface History { health: HealthRecord[]; breeding: BreedingRecord[]; offspring: Pick<Animal, "id" | "tag_id" | "name" | "sex" | "date_of_birth" | "status">[]; parents: Pick<Animal, "id" | "tag_id" | "name" | "sex">[] }

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => <div className="flex justify-between gap-4 py-2 text-sm"><dt className="text-gray-500">{k}</dt><dd className="text-right font-medium">{v ?? "—"}</dd></div>;

export default function LivestockProfile() {
  const { id } = useParams();
  const nav = useNavigate();
  const [edit, setEdit] = React.useState(false);
  const [confirm, setConfirm] = React.useState<"archive" | "delete" | null>(null);
  const a = useGet<Animal>("livestock", `/livestock/${id}`);
  const h = useGet<History>("animal-history", `/livestock/${id}/history`);
  const remove = useSave((hard: boolean) => api.del(`/livestock/${id}`, { hard }), {
    invalidate: ["livestock", "dashboard", "health", "breeding", "finance"], success: "Done", onDone: () => nav("/app/livestock"),
  });

  if (a.isLoading) return <Spinner />;
  if (a.error) return <ErrorState error={a.error} />;
  const an = a.data!;
  const hist = h.data;
  const parentLabel = (pid: string | null) => { const p = hist?.parents.find((x) => x.id === pid); return p ? <Link className="text-forest underline" to={`/app/livestock/${p.id}`}>{p.tag_id}{p.name ? ` · ${p.name}` : ""}</Link> : null; };

  return (
    <>
      <Link to="/app/livestock" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-forest"><ArrowLeft className="h-4 w-4" />All livestock</Link>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <AnimalPhoto path={an.photo_url} />
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{an.name ?? an.tag_id}</h1>
          <p className="text-gray-600">Tag {an.tag_id} · {an.breed} · <span className="capitalize">{an.sex}</span></p>
          <div className="mt-2"><Badge tone={an.status === "active" ? "green" : an.status === "deceased" ? "red" : "gray"}>{titleCase(an.status)}</Badge></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setEdit(true)}><Pencil className="h-4 w-4" />Edit</Button>
          {an.status !== "archived" && <Button variant="outline" onClick={() => setConfirm("archive")}><Archive className="h-4 w-4" />Archive</Button>}
          <Button variant="outline" onClick={() => setConfirm("delete")}><Trash2 className="h-4 w-4 text-red-600" />Delete</Button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Details</CardTitle></CardHeader><CardBody><dl className="divide-y divide-gray-100">
          <Row k="Age" v={ageLabel(an.date_of_birth)} /><Row k="Date of birth" v={formatDate(an.date_of_birth)} />
          <Row k="Weight" v={an.current_weight_kg ? `${an.current_weight_kg} kg` : null} /><Row k="Colour / description" v={an.description} />
          <Row k="Mother" v={parentLabel(an.mother_id)} /><Row k="Father" v={parentLabel(an.father_id)} />
          <Row k="Acquired" v={formatDate(an.acquisition_date)} /><Row k="Source" v={an.acquisition_source} />
          <Row k="Ownership" v={titleCase(an.ownership_status)} /></dl>
          {an.notes && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-gray-50 p-3 text-sm">{an.notes}</p>}</CardBody></Card>

        <Card><CardHeader><CardTitle>Health history</CardTitle><Link to={`/app/health?animal=${an.id}`} className="text-sm font-semibold text-forest underline">Manage</Link></CardHeader>
          <CardBody>{h.isLoading ? <Spinner /> : h.error ? <ErrorState error={h.error} /> : !hist?.health.length ? <p className="text-sm text-gray-500">No health records yet.</p> : (
            <ul className="divide-y divide-gray-100">{hist.health.slice(0, 8).map((r) => (
              <li key={r.id} className="py-2 text-sm"><div className="flex justify-between gap-2"><span className="font-medium">{r.title}</span><span className="text-gray-500">{formatDate(r.record_date)}</span></div>
                <div className="mt-1 flex gap-2"><Badge tone="blue">{titleCase(r.record_type)}</Badge>{r.needs_attention && !r.resolved && <Badge tone="red">Needs attention</Badge>}{r.follow_up_date && !r.resolved && <Badge tone="gold">Follow-up {formatDate(r.follow_up_date)}</Badge>}</div></li>))}</ul>)}</CardBody></Card>

        <Card><CardHeader><CardTitle>Breeding history</CardTitle></CardHeader>
          <CardBody>{!hist?.breeding.length ? <p className="text-sm text-gray-500">No breeding records.</p> : (
            <ul className="divide-y divide-gray-100">{hist.breeding.map((r) => (
              <li key={r.id} className="py-2 text-sm"><div className="flex justify-between"><span>Mated {formatDate(r.mating_date)}</span><Badge tone="green">{titleCase(r.outcome)}</Badge></div>
                <p className="text-gray-600">{r.actual_birth_date ? `Kidded ${formatDate(r.actual_birth_date)} (${r.kids_born ?? 0} kids)` : `Estimated kidding ~${formatDate(r.expected_kidding_date)}`}</p></li>))}</ul>)}</CardBody></Card>

        <Card><CardHeader><CardTitle>Offspring</CardTitle></CardHeader>
          <CardBody>{!hist?.offspring.length ? <p className="text-sm text-gray-500">No registered offspring.</p> : (
            <ul className="divide-y divide-gray-100">{hist.offspring.map((o) => (
              <li key={o.id} className="flex justify-between py-2 text-sm"><Link className="font-medium text-forest underline" to={`/app/livestock/${o.id}`}>{o.tag_id}{o.name ? ` · ${o.name}` : ""}</Link><span className="capitalize text-gray-500">{o.sex} · {ageLabel(o.date_of_birth)}</span></li>))}</ul>)}</CardBody></Card>
      </div>

      <Modal open={edit} onOpenChange={setEdit} title={`Edit ${an.tag_id}`}><AnimalForm animal={an} onDone={() => setEdit(false)} /></Modal>
      <ConfirmDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)} loading={remove.isPending}
        title={confirm === "delete" ? "Delete permanently?" : "Archive this animal?"} confirmLabel={confirm === "delete" ? "Delete permanently" : "Archive"}
        text={confirm === "delete" ? "This permanently deletes the animal along with its health, breeding and offspring links. Consider archiving instead to keep history." : "The animal is hidden from active lists but all its history is kept."}
        onConfirm={() => remove.mutate(confirm === "delete")} />
    </>
  );
}
