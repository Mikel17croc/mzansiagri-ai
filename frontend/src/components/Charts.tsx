import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMonth, formatZAR } from "@/utils/format";

export const COLORS = { forest: "#14532d", field: "#4d9a3a", gold: "#d9a21b", red: "#b91c1c", grid: "#e5e7eb" };
const axis = { fontSize: 12, fill: "#6b7280" };

export function BreedBar({ data }: { data: { breed: string; count: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16 }}>
        <CartesianGrid stroke={COLORS.grid} horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={axis} />
        <YAxis type="category" dataKey="breed" width={120} tick={axis} />
        <Tooltip />
        <Bar dataKey="count" name="Animals" fill={COLORS.field} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

type Series = { month: string; income: string; expenses: string; net: string }[];
const num = (s: Series) => s.map((m) => ({ month: formatMonth(m.month), Income: Number(m.income), Expenses: Number(m.expenses), Net: Number(m.net) }));
const money = (v: unknown) => formatZAR(Number(v));

export function IncomeExpenseBar({ data }: { data: Series }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={num(data)}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="month" tick={axis} /><YAxis tick={axis} width={60} tickFormatter={(v) => `R${v / 1000}k`} />
        <Tooltip formatter={money} /><Legend />
        <Bar dataKey="Income" fill={COLORS.field} radius={[4, 4, 0, 0]} />
        <Bar dataKey="Expenses" fill={COLORS.gold} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function NetLine({ data }: { data: Series }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={num(data)}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="month" tick={axis} /><YAxis tick={axis} width={60} tickFormatter={(v) => `R${v / 1000}k`} />
        <Tooltip formatter={money} />
        <Line type="monotone" dataKey="Net" name="Net profit" stroke={COLORS.forest} strokeWidth={2.5} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function BreedingBar({ data }: { data: { month: string; matings: number; births: number }[] }) {
  const d = data.map((m) => ({ month: formatMonth(m.month), Matings: m.matings, "Kids born": m.births }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={d}>
        <CartesianGrid stroke={COLORS.grid} vertical={false} />
        <XAxis dataKey="month" tick={axis} /><YAxis allowDecimals={false} tick={axis} width={30} />
        <Tooltip /><Legend />
        <Bar dataKey="Matings" fill={COLORS.forest} radius={[4, 4, 0, 0]} />
        <Bar dataKey="Kids born" fill={COLORS.gold} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
