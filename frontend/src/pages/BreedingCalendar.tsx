import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, parseISO, startOfMonth, startOfWeek, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import * as React from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorState, PageHeader, Spinner } from "@/components/ui/feedback";
import { useFarms } from "@/contexts/FarmContext";
import { useAnimals } from "@/hooks/useAnimals";
import { usePage } from "@/hooks/useApi";
import type { BreedingRecord } from "@/types";
import { formatDate } from "@/utils/format";

export default function BreedingCalendar() {
  const { farmId } = useFarms();
  const [month, setMonth] = React.useState(startOfMonth(new Date()));
  const from = startOfWeek(month, { weekStartsOn: 1 }); const to = endOfWeek(endOfMonth(month), { weekStartsOn: 1 });
  const q = usePage<BreedingRecord>("breeding", "/breeding", { farm_id: farmId, expected_from: format(from, "yyyy-MM-dd"), expected_to: format(to, "yyyy-MM-dd"), page_size: 100 });
  const upcoming = usePage<BreedingRecord>("breeding", "/breeding", { farm_id: farmId, expected_from: format(new Date(), "yyyy-MM-dd"), page_size: 100 });
  const animals = useAnimals(farmId);
  const days = eachDayOfInterval({ start: from, end: to });
  const byDay = new Map<string, BreedingRecord[]>();
  (q.data?.items ?? []).filter((r) => !r.actual_birth_date).forEach((r) => byDay.set(r.expected_kidding_date, [...(byDay.get(r.expected_kidding_date) ?? []), r]));
  const soon = (upcoming.data?.items ?? []).filter((r) => !r.actual_birth_date && r.outcome !== "not_pregnant").sort((a, b) => a.expected_kidding_date.localeCompare(b.expected_kidding_date)).slice(0, 8);

  return (
    <>
      <PageHeader title="Breeding calendar" subtitle="Estimated kidding dates (mating + about 150 days). Actual dates can vary." actions={<Button asChild variant="outline"><Link to="/app/breeding">Breeding records</Link></Button>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <Button variant="ghost" size="sm" aria-label="Previous month" onClick={() => setMonth(subMonths(month, 1))}><ChevronLeft className="h-4 w-4" /></Button>
            <CardTitle>{format(month, "MMMM yyyy")}</CardTitle>
            <Button variant="ghost" size="sm" aria-label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight className="h-4 w-4" /></Button>
          </CardHeader>
          <CardBody className="p-2 sm:p-4">
            {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
              <div role="grid" aria-label="Calendar" className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-gray-200 bg-gray-200 text-xs">
                {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d} className="bg-gray-50 p-2 text-center font-semibold text-gray-600">{d}</div>)}
                {days.map((d) => {
                  const key = format(d, "yyyy-MM-dd"); const items = byDay.get(key) ?? [];
                  return (
                    <div key={key} className={`min-h-[64px] bg-white p-1 sm:min-h-[88px] ${isSameMonth(d, month) ? "" : "bg-gray-50 text-gray-400"}`}>
                      <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full ${isToday(d) ? "bg-forest font-bold text-white" : ""}`}>{format(d, "d")}</span>
                      {items.map((r) => <div key={r.id} title={`${animals.label(r.female_id)}: estimated kidding`} className="mt-1 truncate rounded bg-gold-100 px-1 py-0.5 text-[11px] font-medium text-gold-600">{animals.label(r.female_id).split(" · ")[0]}</div>)}
                    </div>);
                })}
              </div>)}
          </CardBody>
        </Card>
        <Card><CardHeader><CardTitle>Upcoming (estimates)</CardTitle></CardHeader><CardBody>
          {soon.length === 0 ? <p className="text-sm text-gray-500">No upcoming kidding events. Record a mating to see estimates here.</p> : (
            <ul className="divide-y divide-gray-100">{soon.map((r) => (
              <li key={r.id} className="py-2 text-sm"><p className="font-semibold">{animals.label(r.female_id)}</p><p className="text-gray-600">~{formatDate(r.expected_kidding_date)} · mated {formatDate(parseISO(r.mating_date).toISOString())}</p></li>))}</ul>)}
        </CardBody></Card>
      </div>
    </>
  );
}
