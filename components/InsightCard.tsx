"use client";

import { AlertTriangle, ArrowRight, Lightbulb, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { Insight } from "@/lib/ai";
import { cn } from "@/lib/utils";

const KIND = {
  alert: { icon: AlertTriangle, label: "Needs action", cls: "bg-[#FDECEC] text-[#B42318]" },
  opportunity: { icon: TrendingUp, label: "Opportunity", cls: "bg-[#EAF5EF] text-[#15803d]" },
  tip: { icon: Lightbulb, label: "Suggestion", cls: "bg-[#FEF4E2] text-[#9A5B00]" },
};

export function InsightCard({ insight, compact }: { insight: Insight; compact?: boolean }) {
  const k = KIND[insight.kind];
  const Icon = k.icon;
  return (
    <div className={cn("rounded-2xl border border-brand-beige/70 bg-white transition hover:shadow-card", compact ? "p-4" : "p-5")}>
      <div className="flex items-start gap-3">
        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", k.cls)}><Icon size={17} /></span>
        <div className="min-w-0 flex-1">
          <p className={cn("text-[11px] font-semibold uppercase tracking-wide", k.cls.split(" ")[1])}>{k.label}</p>
          <p className="mt-0.5 font-semibold leading-snug">{insight.title}</p>
          <p className={cn("mt-1.5 text-sm leading-relaxed text-brand-muted", compact && "line-clamp-2")}>{insight.detail}</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {insight.action && (
              <Link href={insight.action.href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-red hover:gap-2 transition-all">
                {insight.action.label} <ArrowRight size={14} />
              </Link>
            )}
            {insight.impact && !compact && <span className="rounded-full bg-brand-wheat px-2.5 py-0.5 text-xs font-medium text-brand-coffee">{insight.impact}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}
