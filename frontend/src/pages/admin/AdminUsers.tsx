import { Search, Users } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { useAuth } from "@/contexts/AuthContext";
import { usePage, useSave } from "@/hooks/useApi";
import { api } from "@/services/api";
import type { Profile } from "@/types";
import { formatDate } from "@/utils/format";

export default function AdminUsers() {
  const { profile: me } = useAuth();
  const [q, setQ] = React.useState(""); const [dq, setDq] = React.useState(""); const [status, setStatus] = React.useState(""); const [page, setPage] = React.useState(1);
  React.useEffect(() => { const t = setTimeout(() => { setDq(q); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const [target, setTarget] = React.useState<Profile | null>(null);
  const list = usePage<Profile>("admin-users", "/admin/users", { q: dq, status, page, page_size: 20 });
  const change = useSave((v: { id: string; status: "active" | "suspended" }) => api.patch(`/admin/users/${v.id}/status`, { status: v.status }),
    { invalidate: ["admin-users", "admin-dashboard"], success: "Account status updated", onDone: () => setTarget(null) });
  const suspending = target?.status === "active";

  return (
    <>
      <PageHeader title="User management" subtitle="View accounts and control their status." />
      <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2"><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-gray-400" aria-hidden /><Input aria-label="Search users" placeholder="Search name or email" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <Select aria-label="Status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></Select>
      </Card>
      {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} onRetry={() => list.refetch()} /> : list.data!.items.length === 0 ? <EmptyState icon={Users} title="No users found" /> : (
        <>
          <Card className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Name", "Email", "Role", "Joined", "Status", ""].map((h, i) => <th key={i} scope="col" className="px-4 py-3">{h || <span className="sr-only">Actions</span>}</th>)}</tr></thead>
            <tbody className="divide-y divide-gray-100">{list.data!.items.map((u) => (
              <tr key={u.id}><td className="px-4 py-3 font-medium">{u.full_name}</td><td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3"><Badge tone={u.role === "admin" ? "gold" : "gray"}>{u.role}</Badge></td><td className="px-4 py-3">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3"><Badge tone={u.status === "active" ? "green" : "red"}>{u.status}</Badge></td>
                <td className="px-4 py-3 text-right">{u.role !== "admin" && u.id !== me?.id && <Button size="sm" variant="outline" onClick={() => setTarget(u)}>{u.status === "active" ? "Suspend" : "Reactivate"}</Button>}</td></tr>))}</tbody></table></Card>
          <Pagination page={page} pageSize={20} total={list.data!.total} onChange={setPage} />
        </>)}
      <ConfirmDialog open={!!target} onOpenChange={(o) => !o && setTarget(null)} loading={change.isPending}
        title={suspending ? "Suspend this account?" : "Reactivate this account?"} confirmLabel={suspending ? "Suspend" : "Reactivate"}
        text={suspending ? `${target?.full_name} will be unable to use the platform until reactivated. Their data is kept.` : `${target?.full_name} will regain access.`}
        onConfirm={() => target && change.mutate({ id: target.id, status: suspending ? "suspended" : "active" })} />
    </>
  );
}
