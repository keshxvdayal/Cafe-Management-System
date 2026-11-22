"use client";

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { money, moneyShort } from "@/lib/utils";

/** Chart palette — derived from the Wafflesome brand red; validated for colour-blind separation. */
export const SERIES = { red: "#C43531", blue: "#1F6FB5", amber: "#C98A12", green: "#178A5B" };

export const CHANNEL_COLORS: Record<string, string> = { "dine-in": SERIES.red, takeaway: SERIES.blue, zomato: SERIES.amber, swiggy: SERIES.green };
export const CHANNEL_LABELS: Record<string, string> = { "dine-in": "Dine-in", takeaway: "Takeaway", zomato: "Zomato", swiggy: "Swiggy" };
export const PAY_COLORS: Record<string, string> = { upi: SERIES.red, card: SERIES.blue, cash: SERIES.amber, online: SERIES.green };
export const PAY_LABELS: Record<string, string> = { upi: "UPI", card: "Card", cash: "Cash", online: "Delivery apps" };

const axis = { stroke: "#9b8f82", fontSize: 11, tickLine: false, axisLine: false } as const;
const grid = <CartesianGrid stroke="#EFE6D8" strokeDasharray="0" vertical={false} />;

function TipBox({ active, payload, label, fmtLabel }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string | number; fmtLabel?: (l: string | number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-brand-beige bg-white px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-semibold text-brand-ink">{fmtLabel ? fmtLabel(label ?? "") : label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-brand-muted">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold text-brand-ink">{money(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

const legendStyle = { fontSize: 12, color: "#5c5c5c", paddingTop: 8 };

export function TrendChart({ data, series, height = 260, xFmt }: {
  data: Record<string, number | string>[];
  series: { key: string; name: string; color: string; area?: boolean }[];
  height?: number;
  xFmt?: (v: string | number) => string;
}) {
  const anyArea = series.some((s) => s.area);
  // Recharts ignores children wrapped in a Fragment, so these are passed as a flat list.
  const content = [
    <CartesianGrid key="g" stroke="#EFE6D8" vertical={false} />,
    <XAxis key="x" dataKey="x" {...axis} tickFormatter={xFmt} minTickGap={24} />,
    <YAxis key="y" {...axis} tickFormatter={(v) => moneyShort(v)} width={58} />,
    <Tooltip key="t" content={<TipBox fmtLabel={xFmt} />} cursor={{ stroke: "#CBB08A", strokeDasharray: "4 4" }} />,
    series.length > 1 ? <Legend key="l" wrapperStyle={legendStyle} iconType="circle" iconSize={8} /> : null,
  ];
  return (
    <ResponsiveContainer width="100%" height={height}>
      {anyArea ? (
        <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            {series.map((s) => (
              <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.22} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ))}
          </defs>
          {content}
          {series.map((s) => (
            <Area key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} fill={s.area ? `url(#g-${s.key})` : "transparent"} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
          ))}
        </AreaChart>
      ) : (
        <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          {content}
          {series.map((s) => (
            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2} dot={false} activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }} />
          ))}
        </LineChart>
      )}
    </ResponsiveContainer>
  );
}

export function Bars({ data, series, height = 240, xFmt, stacked }: {
  data: Record<string, number | string>[];
  series: { key: string; name: string; color: string }[];
  height?: number;
  xFmt?: (v: string | number) => string;
  stacked?: boolean;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
        {grid}
        <XAxis dataKey="x" {...axis} tickFormatter={xFmt} minTickGap={8} />
        <YAxis {...axis} tickFormatter={(v) => moneyShort(v)} width={58} />
        <Tooltip content={<TipBox fmtLabel={xFmt} />} cursor={{ fill: "rgba(226,209,188,0.35)" }} />
        {series.length > 1 && <Legend wrapperStyle={legendStyle} iconType="circle" iconSize={8} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} stackId={stacked ? "a" : undefined} radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0} stroke={stacked ? "#fff" : undefined} strokeWidth={stacked ? 1 : 0} maxBarSize={36} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Donut with a value legend beside it so every slice is labelled with its amount and share. */
export function Donut({ data, centerLabel, centerValue }: { data: { key: string; name: string; value: number; color: string }[]; centerLabel?: string; centerValue?: string }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-[170px] w-[170px] shrink-0">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={56} outerRadius={80} paddingAngle={2} stroke="#fff" strokeWidth={2} startAngle={90} endAngle={-270}>
              {data.map((d) => <Cell key={d.key} fill={d.color} />)}
            </Pie>
            <Tooltip formatter={(v: number) => money(v)} contentStyle={{ borderRadius: 12, border: "1px solid #E2D1BC", fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
        {centerValue && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[11px] text-brand-muted">{centerLabel}</span>
            <span className="font-display text-lg font-bold">{centerValue}</span>
          </div>
        )}
      </div>
      <ul className="w-full space-y-2.5">
        {data.map((d) => (
          <li key={d.key} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 whitespace-nowrap text-brand-muted">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
              {d.name}
            </span>
            <span className="text-right">
              <span className="font-semibold text-brand-ink">{money(d.value)}</span>
              <span className="ml-2 inline-block w-10 text-xs text-brand-muted">{((d.value / total) * 100).toFixed(0)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Simple ranked horizontal bars (HTML) — easy to read, labelled on every row. */
export function RankBars({ rows, valueFmt, color = SERIES.red }: { rows: { label: string; value: number; sub?: string }[]; valueFmt: (n: number) => string; color?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-3">
      {rows.map((r, i) => (
        <li key={r.label} className="group">
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate"><span className="mr-2 text-xs font-semibold text-brand-muted">{i + 1}</span>{r.label}</span>
            <span className="shrink-0 font-semibold">{valueFmt(r.value)}{r.sub && <span className="ml-1.5 text-xs font-normal text-brand-muted">{r.sub}</span>}</span>
          </div>
          <div className="h-2 rounded-full bg-brand-wheat">
            <div className="h-full rounded-full transition-all group-hover:opacity-80" style={{ width: `${(r.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
