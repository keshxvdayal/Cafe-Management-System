"use client";

import { Store } from "lucide-react";
import { OUTLETS } from "@/lib/data";
import { useStore } from "@/lib/store";

export function OutletPicker({ allowAll = true }: { allowAll?: boolean }) {
  const value = useStore((s) => s.outletView);
  const set = useStore((s) => s.setOutletView);
  return (
    <label className="relative inline-flex items-center">
      <Store size={16} className="pointer-events-none absolute left-3 text-brand-brown" />
      <select value={value} onChange={(e) => set(e.target.value)} className="input !w-auto cursor-pointer appearance-none !py-2.5 pl-9 pr-9 font-medium">
        {allowAll && <option value="all">All 7 outlets</option>}
        {OUTLETS.map((o) => (
          <option key={o.id} value={o.id}>{o.short}</option>
        ))}
      </select>
      <span className="pointer-events-none absolute right-3 text-xs text-brand-muted">▼</span>
    </label>
  );
}
