import { ArrowDownUp, Plus, Search, Sprout } from "lucide-react";
import * as React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { usePage } from "@/hooks/useApi";
import { BREEDS, type Animal } from "@/types";
import { ageLabel, titleCase } from "@/utils/format";

const statusTone = { active: "green", sold: "blue", deceased: "red", archived: "gray" } as const;

export default function Livestock() {
  const { farmId, farms } = useFarms();
  const [q, setQ] = React.useState(""); const [breed, setBreed] = React.useState(""); const [sex, setSex] = React.useState("");
  const [status, setStatus] = React.useState("active"); const [sort, setSort] = React.useState("tag_id"); const [desc, setDesc] = React.useState(false);
  const [page, setPage] = React.useState(1);
  // debounce search
  const [dq, setDq] = React.useState("");
  React.useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);

  const query = usePage<Animal>("livestock", "/livestock", { farm_id: farmId, q: dq, breed, sex, status, sort, desc, page, page_size: 20 });
  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <>
      <PageHeader title="Livestock" subtitle="Every animal on your farm." actions={farms.length > 0 && <Button asChild><Link to="/app/livestock/new"><Plus className="h-4 w-4" />Add animal</Link></Button>} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2"><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-gray-400" aria-hidden />
          <Input aria-label="Search livestock" placeholder="Search tag, name or description" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select aria-label="Breed" value={breed} onChange={(e) => reset(setBreed)(e.target.value)}><option value="">All breeds</option>{BREEDS.map((b) => <option key={b}>{b}</option>)}</Select>
        <Select aria-label="Sex" value={sex} onChange={(e) => reset(setSex)(e.target.value)}><option value="">Both sexes</option><option value="female">Female</option><option value="male">Male</option></Select>
        <Select aria-label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)}><option value="">Any status</option>{["active", "sold", "deceased", "archived"].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</Select>
        <div className="flex gap-2">
          <Select aria-label="Sort by" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="tag_id">Tag ID</option><option value="name">Name</option><option value="breed">Breed</option><option value="date_of_birth">Birth date</option><option value="current_weight_kg">Weight</option><option value="created_at">Date added</option></Select>
          <Button variant="outline" aria-label={desc ? "Sorted descending" : "Sorted ascending"} onClick={() => setDesc((d) => !d)}><ArrowDownUp className="h-4 w-4" /></Button>
        </div>
      </Card>

      {query.isLoading ? <Spinner /> : query.error ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> :
        query.data!.items.length === 0 ? (
          (q || breed || sex || status !== "active") ?
            <EmptyState icon={Search} title="No animals match your filters" text="Try clearing the search or filters." /> :
            <EmptyState icon={Sprout} title="No animals yet" text={farms.length ? "Register your first goat to start tracking breeding, health and finances." : "Add a farm first, then register your animals."}
              action={<Button asChild><Link to={farms.length ? "/app/livestock/new" : "/app/farms?new=1"}>{farms.length ? "Add your first animal" : "Add a farm"}</Link></Button>} />
        ) : (
          <>
            <Card className="hidden overflow-x-auto md:block"><table className="w-full text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Tag", "Name", "Breed", "Sex", "Age", "Weight", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-gray-100">{query.data!.items.map((a) => (
                <tr key={a.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-semibold"><Link className="text-forest underline" to={`/app/livestock/${a.id}`}>{a.tag_id}</Link></td>
                  <td className="px-4 py-3">{a.name ?? "—"}</td><td className="px-4 py-3">{a.breed}</td><td className="px-4 py-3 capitalize">{a.sex}</td>
                  <td className="px-4 py-3">{ageLabel(a.date_of_birth)}</td><td className="px-4 py-3">{a.current_weight_kg ? `${a.current_weight_kg} kg` : "—"}</td>
                  <td className="px-4 py-3"><Badge tone={statusTone[a.status]}>{titleCase(a.status)}</Badge></td></tr>))}</tbody></table></Card>
            <div className="grid gap-3 md:hidden">{query.data!.items.map((a) => (
              <Link key={a.id} to={`/app/livestock/${a.id}`}><Card className="p-4">
                <div className="flex items-center justify-between"><p className="font-bold">{a.tag_id}{a.name && <span className="font-normal text-gray-600"> · {a.name}</span>}</p><Badge tone={statusTone[a.status]}>{titleCase(a.status)}</Badge></div>
                <p className="mt-1 text-sm text-gray-600">{a.breed} · <span className="capitalize">{a.sex}</span> · {ageLabel(a.date_of_birth)}</p></Card></Link>))}</div>
            <Pagination page={page} pageSize={20} total={query.data!.total} onChange={setPage} />
          </>
        )}
    </>
  );
}
