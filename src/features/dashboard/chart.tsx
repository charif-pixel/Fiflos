"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { SERIES } from "@/lib/chart-colors";

/** Avancement des tâches par commission : barres empilées horizontales (terminées / ouvertes / en retard). */
export function CommissionProgressChart({ data }: { data: { name: string; done: number; open: number; late: number }[] }) {
  const height = Math.max(150, data.length * 40 + 60);
  return (
    <div style={{ height }} role="img" aria-label="Tâches par commission : terminées, ouvertes et en retard">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 20, bottom: 4, left: 8 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke="#eef0f3" />
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: "#667085" }} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 12.5, fill: "#344054" }} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: "rgba(11,31,58,0.04)" }} contentStyle={{ borderRadius: 8, border: "1px solid #e4e7ec", fontSize: 12.5, color: "#101828" }} />
          <Legend itemSorter={null} verticalAlign="top" align="left" iconType="circle" wrapperStyle={{ fontSize: 12.5, color: "#344054", paddingBottom: 8 }} />
          <Bar isAnimationActive={false} dataKey="done" name="Terminées" stackId="t" fill={SERIES.green} stroke="#fff" strokeWidth={2} maxBarSize={20} />
          <Bar isAnimationActive={false} dataKey="open" name="Ouvertes" stackId="t" fill={SERIES.blue} stroke="#fff" strokeWidth={2} maxBarSize={20} />
          <Bar isAnimationActive={false} dataKey="late" name="En retard" stackId="t" fill={SERIES.gold} stroke="#fff" strokeWidth={2} radius={[0, 4, 4, 0]} maxBarSize={20} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
