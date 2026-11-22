"use client";

import { Check, RotateCcw, ShieldCheck, X } from "lucide-react";
import { useState } from "react";
import { ALL_NAV } from "@/components/nav";
import { Card, Modal, PageHeader } from "@/components/ui";
import { OUTLETS } from "@/lib/data";
import { ACCESS, ROLES } from "@/lib/roles";
import { useStore } from "@/lib/store";

export default function Settings() {
  const s = useStore();
  const [confirm, setConfirm] = useState(false);
  return (
    <div>
      <PageHeader title="Logins & Access" subtitle="Everyone gets their own login with a 4-digit PIN. Each role only sees the pages it needs — a cashier can't see profit, the kitchen can't see money." />

      <Card title={<span className="flex items-center gap-2"><ShieldCheck size={18} className="text-brand-red" /> Who can see what</span>}>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[720px]">
            <thead className="border-y border-brand-beige/60 bg-brand-cream/60">
              <tr><th className="th">Page</th>{ROLES.map((r) => <th key={r.role} className="th text-center">{r.title}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-brand-beige/50">
              {ALL_NAV.map((n) => (
                <tr key={n.key}>
                  <td className="td"><p className="font-medium">{n.label}</p><p className="text-xs text-brand-muted">{n.hint}</p></td>
                  {ROLES.map((r) => (
                    <td key={r.role} className="td text-center">
                      {ACCESS[r.role].includes(n.key)
                        ? <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-[#EAF5EF] text-[#15803d]"><Check size={15} /></span>
                        : <span className="inline-grid h-7 w-7 place-items-center rounded-full bg-brand-cream text-brand-beige"><X size={14} /></span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Team logins" subtitle="Demo PINs — in the live version each person sets their own">
          <ul className="divide-y divide-brand-beige/60">
            {ROLES.map((r) => (
              <li key={r.role} className="flex items-center justify-between py-3">
                <div><p className="font-medium">{r.person}</p><p className="text-xs text-brand-muted">{r.title} · GK-1 Flagship</p></div>
                <span className="rounded-lg bg-brand-cream px-3 py-1 font-mono text-sm tracking-widest">{r.pin}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Outlets" subtitle={`${OUTLETS.length} outlets connected`}>
          <ul className="divide-y divide-brand-beige/60">
            {OUTLETS.map((o) => (
              <li key={o.id} className="flex items-center justify-between py-2.5 text-sm">
                <span><span className="font-medium">{o.name}</span><span className="ml-2 text-brand-muted">{o.city}</span></span>
                <span className="text-brand-muted">{o.manager}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-5" title="Demo data" subtitle="This prototype keeps its data in this browser, so you can click around freely.">
        <p className="text-sm text-brand-muted">Took orders, paid bills or changed prices while exploring? Reset to start fresh with a busy day of sample data.</p>
        <button className="btn-ghost mt-4" onClick={() => setConfirm(true)}><RotateCcw size={16} /> Reset demo data</button>
      </Card>

      <Modal open={confirm} onClose={() => setConfirm(false)} title="Reset all demo data?"
        footer={<><button className="btn-ghost" onClick={() => setConfirm(false)}>Cancel</button><button className="btn-primary" onClick={() => { s.resetDemo(); s.toast("Demo data reset"); setConfirm(false); }}>Reset</button></>}>
        <p className="text-sm text-brand-muted">All orders, expenses and changes made in this browser will be replaced with fresh sample data. You&apos;ll stay logged in.</p>
      </Modal>
    </div>
  );
}
