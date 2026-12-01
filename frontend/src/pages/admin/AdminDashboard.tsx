import { Activity, Sprout, Tractor, UserCheck, UserPlus, UserX, Users } from "lucide-react";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, PageHeader, Spinner } from "@/components/ui/feedback";
import { useGet } from "@/hooks/useApi";
import type { AdminDashboard as AD } from "@/types";
import { formatDate, titleCase } from "@/utils/format";

export default function AdminDashboard() {
  const q = useGet<AD>("admin-dashboard", "/admin/dashboard");
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const s = q.data!.stats;
  const cards = [
    { icon: Users, label: "Registered users", value: s.total_users }, { icon: Tractor, label: "Registered farms", value: s.total_farms },
    { icon: Sprout, label: "Livestock records", value: s.total_livestock }, { icon: UserCheck, label: "Active users (7 days)", value: s.active_users_7d },
    { icon: UserPlus, label: "New users (30 days)", value: s.new_users_30d }, { icon: UserX, label: "Suspended accounts", value: s.suspended_users },
  ];
  return (
    <>
      <PageHeader title="Administration" subtitle="Platform-level statistics. Private farm finances and health records are never shown here." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{cards.map(({ icon: Icon, label, value }) => (
        <Card key={label} className="p-5"><div className="flex items-center gap-3"><div className="rounded-lg bg-forest-50 p-2.5"><Icon className="h-5 w-5 text-forest" aria-hidden /></div><p className="text-sm text-gray-600">{label}</p></div><p className="mt-3 font-display text-3xl font-extrabold">{value}</p></Card>))}</div>
      <Card className="mt-6"><CardHeader><CardTitle><span className="inline-flex items-center gap-2"><Activity className="h-4 w-4" aria-hidden />Recent platform activity</span></CardTitle></CardHeader><CardBody>
        {q.data!.recent_activity.length === 0 ? <p className="text-sm text-gray-500">No activity yet.</p> : (
          <ul className="divide-y divide-gray-100">{q.data!.recent_activity.map((a) => (
            <li key={a.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span><strong>{a.user_name ?? "System"}</strong> · {titleCase(a.action.replace(/[._]/g, " "))}</span><span className="text-gray-500">{formatDate(a.created_at)}</span></li>))}</ul>)}</CardBody></Card>
    </>
  );
}
