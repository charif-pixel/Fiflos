"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SERIES } from "@/lib/chart-colors";

const fmt = (n: number) => new Intl.NumberFormat("fr-FR", { notation: n >= 1e6 ? "compact" : "standard", maximumFractionDigits: 1 }).format(n);
const full = (n: number) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 }).format(n)} FCFA`;

/** Prévu vs dépensé (engagé + payé) par catégorie — barres horizontales, un seul axe. */
export function BudgetChart({ data }: { data: { name: string; planned: number; spent: number }[] }) {
  const height = Math.max(160, data.length * 56 + 60);
  return (
    <div style={{ height }} role="img" aria-label="Budget prévu et dépensé par catégorie">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 24, bottom: 4, left: 8 }} barGap={2} barCategoryGap="28%">
          <CartesianGrid horizontal={false} stroke="#eef0f3" />
          <XAxis type="number" tickFormatter={fmt} tick={{ fontSize: 12, fill: "#667085" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12.5, fill: "#344054" }} axisLine={false} tickLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(11,31,58,0.04)" }}
            formatter={(v, n) => [full(Number(v)), n]}
            contentStyle={{ borderRadius: 8, border: "1px solid #e4e7ec", fontSize: 12.5, color: "#101828" }}
          />
          <Legend itemSorter={null} verticalAlign="top" align="left" iconType="circle" wrapperStyle={{ fontSize: 12.5, color: "#344054", paddingBottom: 8 }} />
          <Bar isAnimationActive={false} dataKey="planned" name="Prévu" fill={SERIES.blue} radius={[0, 4, 4, 0]} maxBarSize={18} />
          <Bar isAnimationActive={false} dataKey="spent" name="Dépensé (engagé + payé)" fill={SERIES.gold} radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
