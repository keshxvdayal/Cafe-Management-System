"use client";

import { Download, Plus, Sun, Moon, Clock3 } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Badge, Card, HowItHelps, Modal, PageHeader, Segmented, Stat } from "@/components/ui";
import { DAY, startOfDay } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { AttendanceMark, StaffMember } from "@/lib/types";
import { cn, downloadCSV, money } from "@/lib/utils";

const MARKS: { k: AttendanceMark; label: string; short: string; cls: string }[] = [
  { k: "present", label: "Present", short: "P", cls: "bg-[#178A5B] text-white" },
  { k: "late", label: "Late", short: "L", cls: "bg-[#C98A12] text-white" },
  { k: "absent", label: "Absent", short: "A", cls: "bg-brand-red text-white" },
  { k: "leave", label: "Leave", short: "LV", cls: "bg-[#1F6FB5] text-white" },
  { k: "off", label: "Week off", short: "O", cls: "bg-[#E2D1BC] text-brand-coffee" },
];
const markInfo = (k?: AttendanceMark) => MARKS.find((m) => m.k === k);

export default function Staff() {
  const s = useStore();
  const now = useNow();
  const [tab, setTab] = useState<"today" | "month" | "salary">("today");
  const [adding, setAdding] = useState(false);
  const [advanceFor, setAdvanceFor] = useState<StaffMember | null>(null);
  const [paid, setPaid] = useState<Record<string, boolean>>({});
  const t0 = startOfDay(now);
  const days = Array.from({ length: 30 }, (_, i) => t0 - (29 - i) * DAY);

  const todayMarks = s.staff.map((x) => s.attendance[x.id]?.[t0] ?? "present");
  const count = (k: AttendanceMark) => todayMarks.filter((m) => m === k).length;

  const salary = useMemo(() => s.staff.map((x) => {
    const marks = days.map((d) => s.attendance[x.id]?.[d]);
    const present = marks.filter((m) => m === "present").length;
    const late = marks.filter((m) => m === "late").length;
    const off = marks.filter((m) => m === "off").length;
    const leave = marks.filter((m) => m === "leave").length;
    const absent = marks.filter((m) => m === "absent").length;
    const perDay = x.salary / 30;
    const lateCut = Math.max(0, late - 3) * perDay * 0.25; // 3 free late marks, then quarter-day cut
    const earned = perDay * (present + late + off + Math.min(leave, 1));
    const payable = Math.max(0, Math.round(earned - lateCut - x.advance));
    return { x, present, late, off, leave, absent, lateCut: Math.round(lateCut), payable };
  }), [s.staff, s.attendance, t0]); // eslint-disable-line react-hooks/exhaustive-deps

  const hour = new Date(now).getHours();
  const onShift = (sh: StaffMember["shift"]) => sh === "Full day" || (sh === "Morning" ? hour >= 10 && hour < 18 : hour >= 17 || hour < 1);

  return (
    <div>
      <PageHeader title="Staff" subtitle="Attendance, shifts and salary for the GK-1 team. Mark attendance in one tap — salary is worked out automatically at month end."
        actions={<button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add staff</button>} />

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Present today" value={`${count("present") + count("late")} / ${s.staff.length}`} tone="dark" />
        <Stat label="Came late" value={count("late")} />
        <Stat label="Absent / leave" value={count("absent") + count("leave")} tone={count("absent") ? "red" : "default"} />
        <Stat label="Monthly salary bill" value={money(s.staff.reduce((a, x) => a + x.salary, 0))} hint={`${s.staff.length} people`} />
      </div>

      <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: "today", label: "Today" }, { value: "month", label: "30-day attendance" }, { value: "salary", label: "Salary" }]} />

      {tab === "today" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
          <Card title="Mark today's attendance" subtitle="Tap a button next to each name">
            <ul className="divide-y divide-brand-beige/60">
              {s.staff.map((x) => {
                const cur = s.attendance[x.id]?.[t0] ?? "present";
                return (
                  <li key={x.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-wheat font-display font-bold text-brand-brown">{x.name.split(" ").map((p) => p[0]).join("")}</span>
                      <div className="min-w-0"><p className="truncate font-medium">{x.name}</p><p className="text-xs text-brand-muted">{x.role} · {x.shift}</p></div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {MARKS.map((m) => (
                        <button key={m.k} onClick={() => { s.setAttendance(x.id, t0, m.k); }} className={cn("rounded-lg px-2.5 py-1.5 text-xs font-semibold transition", cur === m.k ? m.cls : "bg-brand-cream text-brand-muted hover:bg-brand-wheat")}>{m.label}</button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
          <div className="space-y-5">
            {(["Morning", "Evening"] as const).map((sh) => {
              const people = s.staff.filter((x) => x.shift === sh || x.shift === "Full day");
              const Icon = sh === "Morning" ? Sun : Moon;
              return (
                <Card key={sh} title={<span className="flex items-center gap-2"><Icon size={18} className="text-brand-brown" /> {sh} shift</span>} subtitle={sh === "Morning" ? "10:00 AM – 6:00 PM" : "5:00 PM – 1:00 AM"}
                  action={onShift(sh) ? <Badge tone="green"><Clock3 size={12} /> On now</Badge> : undefined}>
                  <ul className="space-y-2">
                    {people.map((x) => {
                      const m = markInfo(s.attendance[x.id]?.[t0] ?? "present")!;
                      return (
                        <li key={x.id} className="flex items-center justify-between text-sm">
                          <span>{x.name} <span className="text-brand-muted">· {x.role}</span></span>
                          <span className={cn("rounded-md px-2 py-0.5 text-[11px] font-semibold", m.cls)}>{m.label}</span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {tab === "month" && (
        <Card title="Last 30 days" subtitle="Each box is one day. Scroll sideways on a phone.">
          <div className="mb-4 flex flex-wrap gap-3 text-xs">
            {MARKS.map((m) => <span key={m.k} className="flex items-center gap-1.5"><span className={cn("grid h-5 w-6 place-items-center rounded text-[10px] font-bold", m.cls)}>{m.short}</span>{m.label}</span>)}
          </div>
          <div className="-mx-5 overflow-x-auto px-5 scrollbar-thin">
            <table className="border-separate border-spacing-[3px]">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-white pr-3 text-left text-xs font-semibold text-brand-muted">Name</th>
                  {days.map((d) => <th key={d} className="w-7 text-center text-[10px] font-medium text-brand-muted">{new Date(d).getDate()}<br />{new Date(d).toLocaleDateString("en-IN", { weekday: "narrow" })}</th>)}
                </tr>
              </thead>
              <tbody>
                {s.staff.map((x) => (
                  <tr key={x.id}>
                    <td className="sticky left-0 whitespace-nowrap bg-white pr-3 text-sm font-medium">{x.name}</td>
                    {days.map((d) => {
                      const m = markInfo(s.attendance[x.id]?.[d]);
                      return <td key={d} title={m?.label}><span className={cn("grid h-7 w-7 place-items-center rounded text-[10px] font-bold", m?.cls ?? "bg-brand-cream")}>{m?.short ?? ""}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "salary" && (
        <Card title="Salary for the last 30 days" subtitle="Paid days = present + late + weekly offs + 1 paid leave. After 3 late marks, each late cuts a quarter day. Advances are deducted."
          action={<button className="btn-ghost" onClick={() => downloadCSV("wafflesome-salary.csv", [["Name", "Role", "Monthly salary", "Present", "Late", "Off", "Leave", "Absent", "Late cut", "Advance", "Payable"], ...salary.map((r) => [r.x.name, r.x.role, r.x.salary, r.present, r.late, r.off, r.leave, r.absent, r.lateCut, r.x.advance, r.payable])])}><Download size={16} /> Excel</button>}>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60"><tr><th className="th">Name</th><th className="th text-right">Monthly</th><th className="th text-center">Present</th><th className="th text-center">Late</th><th className="th text-center">Absent</th><th className="th text-right">Late cut</th><th className="th text-right">Advance</th><th className="th text-right">To pay</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-brand-beige/50">
                {salary.map((r) => (
                  <tr key={r.x.id}>
                    <td className="td"><p className="font-medium">{r.x.name}</p><p className="text-xs text-brand-muted">{r.x.role}</p></td>
                    <td className="td text-right">{money(r.x.salary)}</td>
                    <td className="td text-center">{r.present}</td>
                    <td className="td text-center">{r.late}</td>
                    <td className="td text-center">{r.absent ? <span className="font-semibold text-brand-red">{r.absent}</span> : 0}</td>
                    <td className="td text-right text-brand-muted">{r.lateCut ? `−${money(r.lateCut)}` : "—"}</td>
                    <td className="td text-right text-brand-muted">{r.x.advance ? `−${money(r.x.advance)}` : <button onClick={() => setAdvanceFor(r.x)} className="text-xs font-medium text-brand-red hover:underline">Give advance</button>}</td>
                    <td className="td text-right font-display text-lg font-bold">{money(r.payable)}</td>
                    <td className="td">{paid[r.x.id] ? <Badge tone="green">Paid</Badge> : <button onClick={() => { setPaid((p) => ({ ...p, [r.x.id]: true })); s.toast(`Salary of ${money(r.payable)} marked paid to ${r.x.name}`); }} className="btn-dark !px-3 !py-1.5 text-xs">Mark paid</button>}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="border-t-2 border-brand-beige"><td className="td font-semibold" colSpan={7}>Total salary to pay</td><td className="td text-right font-display text-xl font-bold text-brand-red">{money(salary.reduce((a, r) => a + r.payable, 0))}</td><td /></tr></tfoot>
            </table>
          </div>
        </Card>
      )}

      <AddStaff open={adding} onClose={() => setAdding(false)} />
      <AdvanceModal staff={advanceFor} onClose={() => setAdvanceFor(null)} />
    </div>
  );
}

function AddStaff({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState("");
  const [role, setRole] = useState("Server");
  const [shift, setShift] = useState<StaffMember["shift"]>("Morning");
  const [salary, setSalary] = useState("");
  return (
    <Modal open={open} onClose={onClose} title="Add a team member"
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!name || !salary} onClick={() => { s.addStaff({ name, role, shift, salary: Number(salary), phone: "—", joined: new Date().toISOString().slice(0, 10), advance: 0 }); s.toast(`${name} added to the team`); setName(""); setSalary(""); onClose(); }}>Add</button></>}>
      <div className="space-y-3">
        <div><label className="label">Full name</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Role</label><select className="input" value={role} onChange={(e) => setRole(e.target.value)}>{["Server", "Barista", "Waffle Chef", "Cashier", "Housekeeping", "Asst. Manager"].map((r) => <option key={r}>{r}</option>)}</select></div>
          <div><label className="label">Monthly salary (₹)</label><input className="input" inputMode="numeric" value={salary} onChange={(e) => setSalary(e.target.value.replace(/\D/g, ""))} /></div>
        </div>
        <div><p className="label">Shift</p><Segmented value={shift} onChange={setShift} options={[{ value: "Morning", label: "Morning" }, { value: "Evening", label: "Evening" }, { value: "Full day", label: "Full day" }]} /></div>
      </div>
    </Modal>
  );
}

function AdvanceModal({ staff, onClose }: { staff: StaffMember | null; onClose: () => void }) {
  const s = useStore();
  const [amt, setAmt] = useState("");
  return (
    <Modal open={!!staff} onClose={onClose} title={`Salary advance — ${staff?.name ?? ""}`}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!Number(amt)} onClick={() => { s.giveAdvance(staff!.id, Number(amt)); s.toast(`${money(Number(amt))} advance recorded — will be cut from salary`); setAmt(""); onClose(); }}>Record advance</button></>}>
      <label className="label">Amount (₹)</label>
      <input autoFocus className="input" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ""))} />
      <p className="mt-2 text-xs text-brand-muted">It will be deducted automatically from this month&apos;s salary.</p>
    </Modal>
  );
}
