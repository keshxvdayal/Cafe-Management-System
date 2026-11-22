"use client";

import { ArrowRight, ChefHat, Crown, Lock, Receipt, Smartphone, UserCog } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ROLES } from "@/lib/roles";
import { useStore } from "@/lib/store";
import type { Role } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICONS: Record<Role, typeof Crown> = { owner: Crown, manager: UserCog, cashier: Receipt, kitchen: ChefHat, waiter: Smartphone };

export default function Login() {
  const router = useRouter();
  const login = useStore((s) => s.login);
  const [role, setRole] = useState<Role>("owner");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState("");
  const [ready, setReady] = useState(false);
  const info = ROLES.find((r) => r.role === role)!;

  useEffect(() => {
    setReady(true);
    const s = useStore.getState().session;
    if (s) router.replace(ROLES.find((r) => r.role === s.role)!.home);
  }, [router]);

  const go = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (pin && pin !== info.pin) {
      setErr("Wrong PIN. For this demo, use the PIN shown below.");
      return;
    }
    login(role, info.person);
    router.push(info.home);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Brand side */}
      <div className="waffle-bg relative hidden overflow-hidden lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="flex items-center gap-3">
          <Image src="/logo-mark.png" alt="" width={56} height={48} priority />
          <Image src="/logo-text.png" alt="Wafflesome" width={170} height={71} priority />
        </div>
        <div>
          <p className="font-script text-3xl text-brand-red">Since 2013</p>
          <h1 className="mt-2 font-display text-5xl font-extrabold leading-[1.05] tracking-tight xl:text-6xl">
            Your whole café,<br />in one place.
          </h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-brand-coffee/90">
            Orders, kitchen, stock, expenses, staff and profit for all 7 Wafflesome outlets, live.
          </p>
          <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
            {[["7", "Outlets"], ["34", "Menu items"], ["1", "Login each"]].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-brand-beige bg-white/70 p-4 backdrop-blur">
                <p className="font-display text-3xl font-bold text-brand-red">{n}</p>
                <p className="text-xs font-medium text-brand-muted">{l}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-sm text-brand-muted">
          Prototype by <a href="https://brioways.com" target="_blank" rel="noreferrer" className="font-semibold text-brand-ink hover:text-brand-red">Brioways</a> for Wafflesome Cafe LLP
        </p>
      </div>

      {/* Login side */}
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <form onSubmit={go} className={cn("w-full max-w-md transition-opacity", ready ? "opacity-100" : "opacity-0")}>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/logo-mark.png" alt="" width={44} height={38} priority />
            <Image src="/logo-text.png" alt="Wafflesome" width={130} height={54} priority />
          </div>
          <h2 className="font-display text-3xl font-bold">Who&apos;s logging in?</h2>
          <p className="mt-1.5 text-sm text-brand-muted">Each person gets their own login and only sees what they need.</p>

          <div className="mt-6 space-y-2.5">
            {ROLES.map((r) => {
              const Icon = ICONS[r.role];
              const active = role === r.role;
              return (
                <button type="button" key={r.role} onClick={() => { setRole(r.role); setPin(""); setErr(""); }}
                  className={cn("flex w-full items-center gap-4 rounded-2xl border-2 bg-white p-3.5 text-left transition",
                    active ? "border-brand-red shadow-lg shadow-brand-red/10" : "border-transparent shadow-card hover:border-brand-beige")}>
                  <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", active ? "bg-brand-red text-white" : "bg-brand-wheat text-brand-brown")}><Icon size={20} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{r.title} <span className="font-normal text-brand-muted">· {r.person}</span></span>
                    <span className="block text-xs leading-snug text-brand-muted">{r.blurb}</span>
                  </span>
                  <span className={cn("h-5 w-5 shrink-0 rounded-full border-2", active ? "border-brand-red bg-brand-red ring-4 ring-inset ring-white" : "border-brand-beige")} />
                </button>
              );
            })}
          </div>

          <label className="label mt-6" htmlFor="pin">4-digit PIN</label>
          <div className="relative">
            <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brand-muted" />
            <input id="pin" inputMode="numeric" maxLength={4} value={pin} onChange={(e) => { setPin(e.target.value.replace(/\D/g, "")); setErr(""); }} placeholder="••••" className="input pl-10 tracking-[0.5em]" />
          </div>
          {err && <p className="mt-2 text-sm text-brand-red">{err}</p>}
          <p className="mt-2 text-xs text-brand-muted">Demo PIN for {info.title}: <span className="font-semibold text-brand-ink">{info.pin}</span> (or leave it empty)</p>

          <button type="submit" className="btn-primary mt-6 w-full !py-3.5 text-base">
            Enter as {info.title} <ArrowRight size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
