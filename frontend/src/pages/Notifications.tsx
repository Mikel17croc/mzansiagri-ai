import { useQuery } from "@tanstack/react-query";
import { Bell, CheckCheck } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from "@/components/ui/feedback";
import { useSave, usePage } from "@/hooks/useApi";
import { api } from "@/services/api";
import type { Notification } from "@/types";
import { cn } from "@/utils/cn";
import { formatDate, titleCase } from "@/utils/format";

export default function Notifications() {
  const [page, setPage] = React.useState(1); const [unreadOnly, setUnreadOnly] = React.useState(false);
  const q = usePage<Notification>("notifications", "/notifications", { page, page_size: 20, unread_only: unreadOnly });
  const mark = useSave((v: { id: string; is_read: boolean }) => api.patch(`/notifications/${v.id}`, { is_read: v.is_read }), { invalidate: ["notifications"] });
  const all = useSave(() => api.post("/notifications/read-all"), { invalidate: ["notifications"], success: "All marked as read" });
  const unread = useQuery({ queryKey: ["notifications", "unread"], queryFn: () => api.get<{ count: number }>("/notifications/unread-count") });

  return (
    <>
      <PageHeader title="Notifications" subtitle="Reminders for kidding, vaccinations, deworming and vet follow-ups."
        actions={<><Button variant="outline" onClick={() => { setUnreadOnly((u) => !u); setPage(1); }}>{unreadOnly ? "Show all" : "Unread only"}</Button>
          <Button variant="outline" disabled={!unread.data?.count} loading={all.isPending} onClick={() => all.mutate(undefined as never)}><CheckCheck className="h-4 w-4" />Mark all read</Button></>} />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data!.items.length === 0 ? (
        <EmptyState icon={Bell} title={unreadOnly ? "You're all caught up" : "No notifications yet"} text="Reminders appear automatically when you record matings and health follow-ups." />
      ) : (
        <>
          <div className="grid gap-2">{q.data!.items.map((n) => (
            <Card key={n.id} className={cn("flex items-start gap-3 p-4", !n.is_read && "border-gold bg-gold-50/40")}>
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2"><p className={cn("text-sm", !n.is_read ? "font-bold" : "font-medium")}>{n.title}</p><Badge tone="gray">{titleCase(n.type)}</Badge></div>
                {n.message && <p className="mt-1 text-sm text-gray-600">{n.message}</p>}
                {n.due_date && <p className="mt-1 text-xs text-gray-500">Due {formatDate(n.due_date)}</p>}
              </div>
              <Button size="sm" variant="ghost" onClick={() => mark.mutate({ id: n.id, is_read: !n.is_read })}>{n.is_read ? "Mark unread" : "Mark read"}</Button>
            </Card>))}</div>
          <Pagination page={page} pageSize={20} total={q.data!.total} onChange={setPage} />
        </>)}
    </>
  );
}
