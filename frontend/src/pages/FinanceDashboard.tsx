import { PiggyBank, Receipt, TrendingDown, TrendingUp } from "lucide-react";
import * as React from "react";
import { Link } from "react-router-dom";
import { IncomeExpenseBar, NetLine } from "@/components/Charts";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/form";
import { useFarms } from "@/contexts/FarmContext";
import { useGet } from "@/hooks/useApi";
import type { FinanceAnalytics } from "@/types";
import { formatZAR, titleCase } from "@/utils/format";
import { format } from "date-fns";

export default function FinanceDashboard() {
  const { farmId, farms } = useFarms();
  const year = new Date().getFullYear();
  const [range, setRange] = React.useState<"year" | "month" | "custom">("year");
  const [from, setFrom] = React.useState(`${year}-01-01`); const [to, setTo] = React.useState(format(new Date(), "yyyy-MM-dd"));
  const params = range === "month" ? { date_from: format(new Date(), "yyyy-MM-01"), date_to: format(new Date(), "yyyy-MM-dd") } : range === "custom" ? { date_from: from, date_to: to } : { date_from: `${year}-01-01`, date_to: format(new Date(), "yyyy-MM-dd") };
  const q = useGet<FinanceAnalytics>("finance-analytics", "/analytics/finance", { farm_id: farmId, ...params });

  const actions = <><Button asChild variant="outline"><Link to="/app/finance/transactions"><Receipt className="h-4 w-4" />Transactions</Link></Button></>;
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  const d = q.data!; const s = d.summary; const profit = Number(s.net_profit);

  return (
    <>
      <PageHeader title="Finance" subtitle="Actual income and expenses from your recorded transactions (in ZAR)." actions={actions} />
      <Card className="mb-4 flex flex-wrap items-center gap-3 p-4">
        <Select aria-label="Period" className="w-auto" value={range} onChange={(e) => setRange(e.target.value as typeof range)}><option value="year">This year</option><option value="month">This month</option><option value="custom">Custom range</option></Select>
        {range === "custom" && <><Input aria-label="From" type="date" className="w-auto" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /><Input aria-label="To" type="date" className="w-auto" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></>}
      </Card>

      {s.transaction_count === 0 ? (
        <EmptyState icon={PiggyBank} title="No transactions in this period" text={farms.length ? "Record income and expenses to see profit, trends and category breakdowns." : "Add a farm first, then record transactions."}
          action={<Button asChild><Link to="/app/finance/transactions">Add a transaction</Link></Button>} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-5"><p className="flex items-center gap-2 text-sm text-gray-600"><TrendingUp className="h-4 w-4 text-field" />Total income</p><p className="mt-2 font-display text-2xl font-extrabold">{formatZAR(s.total_income)}</p></Card>
            <Card className="p-5"><p className="flex items-center gap-2 text-sm text-gray-600"><TrendingDown className="h-4 w-4 text-gold" />Total expenses</p><p className="mt-2 font-display text-2xl font-extrabold">{formatZAR(s.total_expenses)}</p></Card>
            <Card className="p-5"><p className="flex items-center gap-2 text-sm text-gray-600"><PiggyBank className="h-4 w-4 text-forest" />Net profit</p><p className={`mt-2 font-display text-2xl font-extrabold ${profit < 0 ? "text-red-700" : "text-forest"}`}>{formatZAR(s.net_profit)}</p></Card>
            <Card className="p-5"><p className="text-sm text-gray-600">Profit margin</p><p className="mt-2 font-display text-2xl font-extrabold">{s.profit_margin_pct !== null ? `${s.profit_margin_pct}%` : "n/a"}</p><div className="mt-1"><Badge tone={profit > 0 ? "green" : profit < 0 ? "red" : "gray"}>{profit > 0 ? "Profitable" : profit < 0 ? "Running at a loss" : "Break-even"}</Badge></div></Card>
          </div>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card><CardHeader><CardTitle>Income vs expenses by month</CardTitle></CardHeader><CardBody><IncomeExpenseBar data={d.monthly} /></CardBody></Card>
            <Card><CardHeader><CardTitle>Net profit trend</CardTitle></CardHeader><CardBody><NetLine data={d.monthly} /></CardBody></Card>
          </div>
          <Card className="mt-6"><CardHeader><CardTitle>By category</CardTitle></CardHeader><CardBody>
            <div className="grid gap-6 sm:grid-cols-2">{(["income", "expense"] as const).map((t) => (
              <div key={t}><h4 className="mb-2 text-sm font-semibold uppercase text-gray-500">{t === "income" ? "Income" : "Expenses"}</h4>
                <ul className="divide-y divide-gray-100">{s.by_category.filter((c) => c.type === t).sort((a, b) => Number(b.total) - Number(a.total)).map((c) => (
                  <li key={c.category} className="flex justify-between py-2 text-sm"><span>{titleCase(c.category)}</span><span className="font-semibold">{formatZAR(c.total)}</span></li>))}</ul></div>))}</div>
          </CardBody></Card>
        </>)}
    </>
  );
}
