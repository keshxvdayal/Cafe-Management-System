"use client";

import { ArrowLeft, ArrowRight, Boxes, ChefHat, IndianRupee, LayoutDashboard, ShoppingBag, Sparkles, Users } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  {
    icon: LayoutDashboard,
    title: "Welcome to Wafflesome HQ",
    text: "Your whole café business in one place — no more registers, Excel sheets or separate apps. Here's a 1-minute tour of what it does.",
    points: ["Works on laptop, tablet and phone", "Every person gets their own login", "All 7 outlets in one dashboard"],
  },
  {
    icon: ShoppingBag,
    title: "1. Take the order",
    text: "The waiter picks a table on the phone, taps the items, and presses “Send to Kitchen”. The bill is made in one click — Cash, UPI or Card.",
    points: ["No paper KOTs", "Discounts and GST calculated automatically", "Zomato & Swiggy orders in the same list"],
  },
  {
    icon: ChefHat,
    title: "2. Kitchen screen",
    text: "The kitchen sees every new order instantly on a big screen, with a timer. They tap “Start” and “Ready” — the waiter knows when to serve.",
    points: ["Late orders turn red", "Special notes like “less sweet” are highlighted"],
  },
  {
    icon: Boxes,
    title: "3. Stock that updates itself",
    text: "Every waffle sold automatically uses up premix, Nutella, strawberries, milk… You get an alert before anything runs out, and can re-order in one tap.",
    points: ["Know exactly what's left", "Wastage tracked", "Purchase orders to vendors"],
  },
  {
    icon: IndianRupee,
    title: "4. Money in, money out",
    text: "Every expense — rent, gas, milk, vendor bills — is entered with a category. You see what you owe each vendor, and the real profit at the end of the day and month.",
    points: ["Day-end cash counter check", "Monthly profit & loss report", "Download to Excel anytime"],
  },
  {
    icon: Users,
    title: "5. Staff & customers",
    text: "Mark attendance, plan shifts and see salary due for the month. Customers earn loyalty points, and you can reply to reviews from one place.",
    points: ["Late / absent at a glance", "Salary auto-calculated", "Gold, Silver & Regular customers"],
  },
  {
    icon: Sparkles,
    title: "6. AI Assistant",
    text: "Our AI reads your numbers every day and tells you what to do — what to re-order, which day will be busy, which outlet needs attention. You can also just ask it questions.",
    points: ["“What is my profit today?”", "“What should I re-order?”", "“Which outlet is doing best?”"],
  },
];

export function Tour({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [i, setI] = useState(0);
  if (!open) return null;
  const s = STEPS[i];
  const Icon = s.icon;
  const last = i === STEPS.length - 1;
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-brand-ink/50 p-4 backdrop-blur-sm">
      <div className="animate-pop w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="waffle-bg relative px-8 pb-6 pt-8">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-red text-white shadow-lg shadow-brand-red/30"><Icon size={26} /></div>
          <h3 className="mt-4 font-display text-2xl font-bold">{s.title}</h3>
          <button onClick={() => { setI(0); onClose(); }} className="absolute right-5 top-5 text-sm font-medium text-brand-muted hover:text-brand-red">Skip</button>
        </div>
        <div className="px-8 py-6">
          <p className="leading-relaxed text-brand-ink/90">{s.text}</p>
          <ul className="mt-4 space-y-2">
            {s.points.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm text-brand-muted"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-red" />{p}</li>
            ))}
          </ul>
        </div>
        <div className="flex items-center justify-between border-t border-brand-beige/60 px-8 py-4">
          <div className="flex gap-1.5">
            {STEPS.map((_, k) => <span key={k} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-6 bg-brand-red" : "w-1.5 bg-brand-beige")} />)}
          </div>
          <div className="flex gap-2">
            {i > 0 && <button onClick={() => setI(i - 1)} className="btn-ghost !px-3"><ArrowLeft size={16} /></button>}
            <button onClick={() => (last ? (setI(0), onClose()) : setI(i + 1))} className="btn-primary">
              {last ? "Start exploring" : "Next"} {!last && <ArrowRight size={16} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
