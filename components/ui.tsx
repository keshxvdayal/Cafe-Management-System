"use client";

import { HelpCircle, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="font-script text-xl text-brand-red">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-bold tracking-tight text-brand-ink md:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-brand-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className, title, subtitle, action }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: string; action?: ReactNode }) {
  return (
    <section className={cn("card p-5", className)}>
      {(title || action) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-lg font-semibold text-brand-ink">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-brand-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({
  label, value, hint, icon, tone = "default", delta, help,
}: {
  label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: "default" | "red" | "dark" | "green"; delta?: { value: number; label: string }; help?: string;
}) {
  const tones = {
    default: "bg-white border-brand-beige/70",
    red: "bg-brand-red text-white border-brand-red",
    dark: "bg-brand-ink text-white border-brand-ink",
    green: "bg-[#EAF5EF] border-[#CDE7D8]",
  };
  const muted = tone === "red" || tone === "dark" ? "text-white/75" : "text-brand-muted";
  return (
    <div className={cn("relative rounded-2xl border p-5 shadow-card", tones[tone])}>
      <div className="flex items-center justify-between">
        <p className={cn("text-[13px] font-medium", muted)}>{label}</p>
        <div className="flex items-center gap-1.5">
          {help && <Tip text={help} light={tone === "red" || tone === "dark"} />}
          {icon && <span className={cn("grid h-9 w-9 place-items-center rounded-xl", tone === "default" || tone === "green" ? "bg-brand-wheat text-brand-brown" : "bg-white/15 text-white")}>{icon}</span>}
        </div>
      </div>
      <p className="mt-2 font-display text-[30px] font-bold leading-none tracking-tight tabular-nums">{value}</p>
      {(hint || delta) && (
        <div className={cn("mt-2.5 flex flex-wrap items-center gap-2 text-xs", muted)}>
          {delta && (
            <span className={cn("rounded-full px-2 py-0.5 font-semibold", tone === "red" || tone === "dark" ? "bg-white/15 text-white" : delta.value >= 0 ? "bg-[#EAF5EF] text-[#15803d]" : "bg-[#FDECEC] text-[#B42318]")}>
              {delta.value >= 0 ? "▲" : "▼"} {Math.abs(delta.value * 100).toFixed(0)}%
            </span>
          )}
          {delta && <span>{delta.label}</span>}
          {hint && <span>{hint}</span>}
        </div>
      )}
    </div>
  );
}

const badgeTones = {
  red: "bg-[#FDECEC] text-[#B42318]",
  amber: "bg-[#FEF4E2] text-[#9A5B00]",
  green: "bg-[#EAF5EF] text-[#15803d]",
  blue: "bg-[#E8F1FA] text-[#1F5F99]",
  gray: "bg-[#F1EEE9] text-brand-muted",
  brown: "bg-brand-wheat text-brand-coffee",
  dark: "bg-brand-ink text-white",
};

export function Badge({ children, tone = "gray", className }: { children: ReactNode; tone?: keyof typeof badgeTones; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", badgeTones[tone], className)}>{children}</span>;
}

export function Tip({ text, light }: { text: string; light?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" aria-label="What is this?" onClick={() => setOpen((v) => !v)} className={cn("rounded-full", light ? "text-white/70 hover:text-white" : "text-brand-muted/70 hover:text-brand-red")}>
        <HelpCircle size={15} />
      </button>
      {open && (
        <span className="absolute right-0 top-6 z-30 w-60 rounded-xl bg-brand-ink p-3 text-left text-xs font-normal leading-relaxed text-white shadow-xl">{text}</span>
      )}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-brand-ink/40 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onClose}>
      <div className={cn("animate-pop flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-brand-beige/60 px-6 py-4">
          <h3 className="font-display text-xl font-semibold">{title}</h3>
          <button onClick={onClose} className="rounded-full p-1.5 text-brand-muted hover:bg-brand-wheat" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5 scrollbar-thin">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-brand-beige/60 px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  return (
    <div className={cn("inline-flex flex-wrap rounded-xl border border-brand-beige bg-white p-1", className)}>
      {options.map((o) => (
        <button key={o.value} onClick={() => onChange(o.value)} className={cn("rounded-lg px-3 py-1.5 text-sm font-medium transition", value === o.value ? "bg-brand-red text-white shadow" : "text-brand-muted hover:text-brand-ink")}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-brand-wheat text-brand-brown">{icon}</div>
      <p className="font-display text-lg font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-brand-muted">{text}</p>}
    </div>
  );
}

export function Progress({ value, tone = "red" }: { value: number; tone?: "red" | "amber" | "green" }) {
  const c = tone === "red" ? "bg-brand-red" : tone === "amber" ? "bg-[#C98A12]" : "bg-[#178A5B]";
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-brand-wheat">
      <div className={cn("h-full rounded-full transition-all", c)} style={{ width: `${Math.max(2, Math.min(100, value * 100))}%` }} />
    </div>
  );
}

/** A friendly one-line explanation shown at the top of each page for first-time viewers. */
export function HowItHelps({ children }: { children: ReactNode }) {
  return (
    <div className="mb-6 flex items-start gap-3 rounded-2xl border border-dashed border-brand-sand bg-brand-wheat/60 px-4 py-3 text-sm text-brand-coffee">
      <span className="mt-0.5 font-script text-lg leading-none text-brand-red">Tip</span>
      <p className="leading-relaxed">{children}</p>
    </div>
  );
}
