import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil, Plus, Receipt, Trash2 } from "lucide-react";
import * as React from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { useAnimals } from "@/hooks/useAnimals";
import { usePage, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, type Transaction } from "@/types";
import { formatDate, formatZAR, titleCase, todayISO } from "@/utils/format";

const schema = z.object({
  farm_id: z.string().min(1), type: z.enum(["income", "expense"]), category: z.string().min(1, "Select a category"),
  description: z.string().max(300).optional(),
  amount_zar: z.string().min(1, "Enter an amount").refine((v) => /^\d+(\.\d{1,2})?$/.test(v) && Number(v) > 0, "Enter an amount greater than 0 with up to 2 decimals"),
  transaction_date: z.string().min(1, "Enter the date"), livestock_id: z.string().optional(), notes: z.string().max(2000).optional(),
});
type F = z.infer<typeof schema>;
const cats = (t: "income" | "expense") => (t === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES) as readonly string[];

function TxForm({ tx, onDone }: { tx?: Transaction; onDone: () => void }) {
  const { farms, farmId } = useFarms();
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues: tx ? { farm_id: tx.farm_id, type: tx.type, category: tx.category, description: tx.description ?? "", amount_zar: tx.amount_zar, transaction_date: tx.transaction_date, livestock_id: tx.livestock_id ?? "", notes: tx.notes ?? "" }
      : { farm_id: farmId ?? farms[0]?.id ?? "", type: "expense", category: "", transaction_date: todayISO() } });
  const type = watch("type"); const fid = watch("farm_id");
  const animals = useAnimals(fid);
  const save = useSave((v: F) => {
    const body = { ...v, description: v.description || null, notes: v.notes || null, livestock_id: v.livestock_id || null };
    if (tx) { const { farm_id: _f, type: _t, ...rest } = body; return api.patch(`/finance/${tx.id}`, rest); }
    return api.post("/finance", body);
  }, { invalidate: ["finance", "finance-analytics", "dashboard"], success: tx ? "Transaction updated" : "Transaction saved", onDone });
  return (
    <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4" noValidate>
      {!tx && <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-2 gap-2">{(["income", "expense"] as const).map((t) => (
        <label key={t} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border text-sm font-semibold ${type === t ? (t === "income" ? "border-field bg-field-50 text-forest" : "border-gold bg-gold-50 text-gold-600") : "border-gray-300"}`}>
          <input type="radio" value={t} className="sr-only" {...register("type", { onChange: () => setValue("category", "") })} />{titleCase(t)}</label>))}</div>}
      {!tx && farms.length > 1 && <Field label="Farm" htmlFor="farm"><Select id="farm" {...register("farm_id")}>{farms.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="cat" error={errors.category?.message}><Select id="cat" {...register("category")}><option value="" disabled>Select…</option>{cats(type).map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</Select></Field>
        <Field label="Amount (ZAR)" htmlFor="amt" error={errors.amount_zar?.message}><Input id="amt" inputMode="decimal" placeholder="0.00" {...register("amount_zar")} /></Field>
        <Field label="Date" htmlFor="dt" error={errors.transaction_date?.message}><Input id="dt" type="date" {...register("transaction_date")} /></Field>
        <Field label="Related animal (optional)" htmlFor="an"><Select id="an" {...register("livestock_id")}><option value="">None</option>{animals.list.map((a) => <option key={a.id} value={a.id}>{animals.label(a.id)}</option>)}</Select></Field>
      </div>
      <Field label="Description" htmlFor="desc"><Input id="desc" {...register("description")} /></Field>
      <Field label="Notes" htmlFor="notes"><Textarea id="notes" {...register("notes")} /></Field>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending}>{tx ? "Save changes" : "Save transaction"}</Button></div>
    </form>
  );
}

export default function Transactions() {
  const { farmId, farms } = useFarms();
  const [type, setType] = React.useState(""); const [category, setCategory] = React.useState("");
  const [from, setFrom] = React.useState(""); const [to, setTo] = React.useState(""); const [page, setPage] = React.useState(1);
  const [editing, setEditing] = React.useState<Transaction | "new" | null>(null); const [deleting, setDeleting] = React.useState<Transaction | null>(null);
  const q = usePage<Transaction>("finance", "/finance", { farm_id: farmId, type, category, date_from: from, date_to: to, page, page_size: 20 });
  const del = useSave((id: string) => api.del(`/finance/${id}`), { invalidate: ["finance", "finance-analytics", "dashboard"], success: "Transaction deleted", onDone: () => setDeleting(null) });
  const catList = type ? cats(type as "income" | "expense") : [...INCOME_CATEGORIES, ...EXPENSE_CATEGORIES];

  return (
    <>
      <PageHeader title="Transactions" subtitle="Every income and expense you've recorded." actions={<>
        <Button asChild variant="outline"><Link to="/app/finance">Finance overview</Link></Button>
        {farms.length > 0 && <Button onClick={() => setEditing("new")}><Plus className="h-4 w-4" />Add transaction</Button>}</>} />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select aria-label="Type" value={type} onChange={(e) => { setType(e.target.value); setCategory(""); setPage(1); }}><option value="">Income and expenses</option><option value="income">Income</option><option value="expense">Expenses</option></Select>
        <Select aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}><option value="">All categories</option>{catList.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}</Select>
        <Input aria-label="From date" type="date" value={from} max={to || undefined} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
        <Input aria-label="To date" type="date" value={to} min={from || undefined} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
      </Card>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data!.items.length === 0 ? (
        <EmptyState icon={Receipt} title="No transactions found" text={farms.length ? "Add your first income or expense, or adjust your filters." : "Add a farm first."} action={farms.length ? <Button onClick={() => setEditing("new")}>Add transaction</Button> : undefined} />
      ) : (
        <>
          <Card className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500"><tr><th scope="col" className="px-4 py-3">Date</th><th scope="col" className="px-4 py-3">Category</th><th scope="col" className="px-4 py-3">Description</th><th scope="col" className="px-4 py-3 text-right">Amount</th><th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className="divide-y divide-gray-100">{q.data!.items.map((t) => (
              <tr key={t.id}><td className="px-4 py-3 whitespace-nowrap">{formatDate(t.transaction_date)}</td>
                <td className="px-4 py-3"><Badge tone={t.type === "income" ? "green" : "gold"}>{titleCase(t.category)}</Badge></td>
                <td className="px-4 py-3 text-gray-700">{t.description ?? "—"}</td>
                <td className={`px-4 py-3 text-right font-semibold whitespace-nowrap ${t.type === "income" ? "text-forest" : "text-charcoal"}`}>{t.type === "income" ? "+" : "−"}{formatZAR(t.amount_zar)}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap"><Button variant="ghost" size="sm" aria-label="Edit transaction" onClick={() => setEditing(t)}><Pencil className="h-4 w-4" /></Button><Button variant="ghost" size="sm" aria-label="Delete transaction" onClick={() => setDeleting(t)}><Trash2 className="h-4 w-4 text-red-600" /></Button></td></tr>))}</tbody></table></Card>
          <Pagination page={page} pageSize={20} total={q.data!.total} onChange={setPage} />
        </>)}
      <Modal open={editing !== null} onOpenChange={(o) => !o && setEditing(null)} title={editing === "new" ? "Add transaction" : "Edit transaction"}>{editing !== null && <TxForm tx={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />}</Modal>
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title="Delete transaction?" confirmLabel="Delete" loading={del.isPending} text={deleting ? `${titleCase(deleting.category)} of ${formatZAR(deleting.amount_zar)} on ${formatDate(deleting.transaction_date)} will be permanently removed.` : ""} onConfirm={() => deleting && del.mutate(deleting.id)} />
    </>
  );
}
