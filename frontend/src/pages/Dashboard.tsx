import { Baby, HeartPulse, PiggyBank, Plus, Sprout, TrendingDown, TrendingUp, Venus, Mars, Wallet } from "lucide-react";
import { Link } from "react-router-dom";
import { BreedBar, BreedingBar, IncomeExpenseBar, NetLine } from "@/components/Charts";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui/feedback";
import { useFarms } from "@/contexts/FarmContext";
import { useAuth } from "@/contexts/AuthContext";
import { useGet } from "@/hooks/useApi";
import type { Dashboard as D } from "@/types";
import { formatDate, formatZAR, titleCase } from "@/utils/format";

function Stat({ icon: Icon, label, value, tone = "forest", to }: { icon: React.ElementType; label: string; value: React.ReactNode; tone?: "forest" | "gold" | "red"; to?: string }) {
  const c = { forest: "bg-forest-50 text-forest", gold: "bg-gold-50 text-gold-600", red: "bg-red-50 text-red-700" }[tone];
  const body = (
    <Card className="h-full p-5">
      <div className="flex items-center gap-3"><div className={`rounded-lg p-2.5 ${c}`}><Icon className="h-5 w-5" aria-hidden /></div><p className="text-sm text-gray-600">{label}</p></div>
      <p className="mt-3 font-display text-2xl font-extrabold">{value}</p>
    </Card>
  );
  return to ? <Link to={to} className="block hover:opacity-90">{body}</Link> : body;
}

export default function Dashboard() {
  const { farmId, farms, loading: farmsLoading } = useFarms();
  const { profile } = useAuth();
  const q = useGet<D>("dashboard", "/analytics/dashboard", { farm_id: farmId });

  if (farmsLoading || q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data!;

  if (farms.length === 0) return (
    <>
      <PageHeader title={`Welcome, ${profile?.full_name.split(" ")[0]}`} subtitle="Let's set up your first farm." />
      <EmptyState icon={Sprout} title="Add your farm to get started" text="Your dashboard fills with real statistics as you add animals, breeding, health and finance records."
        action={<Button asChild><Link to="/app/farms?new=1"><Plus className="h-4 w-4" />Add your farm</Link></Button>} />
    </>
  );

  const net = Number(d.finance.net_profit);
  return (
    <>
      <PageHeader title="Dashboard" subtitle="A live summary calculated from your records." actions={<>
        <Button asChild variant="outline"><Link to="/app/finance"><Wallet className="h-4 w-4" />Add transaction</Link></Button>
        <Button asChild><Link to="/app/livestock/new"><Plus className="h-4 w-4" />Add animal</Link></Button></>} />

      {!d.has_data && (
        <div className="mb-6"><EmptyState icon={Sprout} title="No records yet" text="Add your first animal or transaction and your charts will appear here."
          action={<div className="flex gap-2"><Button asChild><Link to="/app/livestock/new">Add first animal</Link></Button><Button asChild variant="outline"><Link to="/app/finance">Add first transaction</Link></Button></div>} /></div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={Sprout} label="Total livestock" value={d.livestock.total_livestock} to="/app/livestock" />
        <Stat icon={Sprout} label="Total goats" value={d.livestock.total_goats} to="/app/livestock" />
        <Stat icon={Venus} label="Breeding females" value={d.livestock.breeding_females} />
        <Stat icon={Mars} label="Breeding males" value={d.livestock.breeding_males} />
        <Stat icon={Baby} label="Pregnant animals" value={d.breeding.pregnant_animals} tone="gold" to="/app/breeding" />
        <Stat icon={Baby} label="Kids born (last 30 days)" value={d.breeding.recent_births} tone="gold" />
        <Stat icon={HeartPulse} label="Need health attention" value={d.health.animals_needing_attention} tone={d.health.animals_needing_attention ? "red" : "forest"} to="/app/health" />
        <Stat icon={PiggyBank} label="Net profit this month" value={<span className={net < 0 ? "text-red-700" : ""}>{formatZAR(d.finance.net_profit)}</span>} tone={net < 0 ? "red" : "forest"} to="/app/finance" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Stat icon={TrendingUp} label="Income this month" value={formatZAR(d.finance.monthly_income)} />
        <Stat icon={TrendingDown} label="Expenses this month" value={formatZAR(d.finance.monthly_expenses)} tone="gold" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Livestock population by breed</CardTitle></CardHeader><CardBody>
          {d.livestock.by_breed.length ? <BreedBar data={d.livestock.by_breed} /> : <p className="py-10 text-center text-sm text-gray-500">Add animals to see your population.</p>}</CardBody></Card>
        <Card><CardHeader><CardTitle>Income vs expenditure</CardTitle></CardHeader><CardBody>
          {d.finance.series.length ? <IncomeExpenseBar data={d.finance.series} /> : <p className="py-10 text-center text-sm text-gray-500">Record transactions to see this chart.</p>}</CardBody></Card>
        <Card><CardHeader><CardTitle>Monthly net profit</CardTitle></CardHeader><CardBody>
          {d.finance.series.length ? <NetLine data={d.finance.series} /> : <p className="py-10 text-center text-sm text-gray-500">No financial data yet.</p>}</CardBody></Card>
        <Card><CardHeader><CardTitle>Breeding activity</CardTitle></CardHeader><CardBody>
          {d.breeding.activity_by_month.length ? <BreedingBar data={d.breeding.activity_by_month} /> : <p className="py-10 text-center text-sm text-gray-500">Record matings to see activity.</p>}</CardBody></Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Upcoming kidding (estimates)</CardTitle><Link to="/app/breeding/calendar" className="text-sm font-semibold text-forest underline">Calendar</Link></CardHeader>
          <CardBody>{d.breeding.upcoming_kidding.length ? (
            <ul className="divide-y divide-gray-100">{d.breeding.upcoming_kidding.slice(0, 5).map((r) => (
              <li key={r.id} className="flex justify-between py-2 text-sm"><span>Mated {formatDate(r.mating_date)}</span><span className="font-semibold">~{formatDate(r.expected_kidding_date)}</span></li>))}</ul>
          ) : <p className="text-sm text-gray-500">No upcoming kidding events.</p>}</CardBody></Card>
        <Card><CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardBody>{d.recent_activity.length ? (
            <ul className="divide-y divide-gray-100">{d.recent_activity.map((a) => (
              <li key={a.id} className="flex justify-between py-2 text-sm"><span>{titleCase(a.action.replace(".", " "))}</span><span className="text-gray-500">{formatDate(a.created_at)}</span></li>))}</ul>
          ) : <p className="text-sm text-gray-500">Your recent actions will appear here.</p>}</CardBody></Card>
      </div>
    </>
  );
}
