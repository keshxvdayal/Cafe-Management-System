"use client";

import { Pencil, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useNow } from "@/components/AppShell";
import { Badge, Card, HowItHelps, Modal, PageHeader } from "@/components/ui";
import { CATEGORIES, LIVE_OUTLET, RECIPES, itemFoodCost, itemSales30 } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { MenuItem } from "@/lib/types";
import { cn, fmtQty, money, num } from "@/lib/utils";

type Tag = "Star" | "Crowd favourite" | "Hidden gem" | "Rethink";
const TAG_INFO: Record<Tag, { tone: "green" | "blue" | "amber" | "red"; text: string }> = {
  Star: { tone: "green", text: "Sells a lot and earns well — keep it front and centre." },
  "Crowd favourite": { tone: "blue", text: "Sells a lot but earns less — try a small price rise." },
  "Hidden gem": { tone: "amber", text: "Earns well but sells less — promote it more." },
  Rethink: { tone: "red", text: "Sells less and earns less — change it or remove it." },
};

export default function MenuPage() {
  const s = useStore();
  const now = useNow(600_000);
  const canEdit = s.session!.role === "owner" || s.session!.role === "manager";
  const [cat, setCat] = useState("All");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<MenuItem | null>(null);
  const [adding, setAdding] = useState(false);

  const sales = useMemo(() => itemSales30(LIVE_OUTLET, now, s.menu), [now, s.menu]);
  const rows = useMemo(() => {
    const data = s.menu.map((m) => {
      const cost = itemFoodCost(m.id, s.ingredients);
      const units = sales.find((x) => x.item.id === m.id)?.units ?? 0;
      const margin = (m.price - cost) / m.price;
      return { m, cost, units, margin };
    });
    const medUnits = [...data].sort((a, b) => a.units - b.units)[Math.floor(data.length / 2)].units;
    const medMargin = [...data].sort((a, b) => a.margin - b.margin)[Math.floor(data.length / 2)].margin;
    return data.map((d) => ({
      ...d,
      tag: (d.units >= medUnits ? (d.margin >= medMargin ? "Star" : "Crowd favourite") : d.margin >= medMargin ? "Hidden gem" : "Rethink") as Tag,
    }));
  }, [s.menu, s.ingredients, sales]);

  const filtered = rows.filter((r) => (cat === "All" || r.m.category === cat) && r.m.name.toLowerCase().includes(q.toLowerCase()));
  const soldOut = s.menu.filter((m) => !m.available).length;

  return (
    <div>
      <PageHeader title="Menu & Prices" subtitle="All items, their prices, what each one costs you to make, and how well it sells. Mark an item 'Sold out' and it disappears from the order screen instantly."
        actions={canEdit && <button className="btn-primary" onClick={() => setAdding(true)}><Plus size={16} /> Add item</button>} />
      <HowItHelps>The cost of every item is worked out from its recipe (how much premix, Nutella, milk… it uses). When an ingredient&apos;s price changes, your margins update on their own.</HowItHelps>

      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(TAG_INFO) as Tag[]).map((t) => (
          <div key={t} className="card p-4">
            <Badge tone={TAG_INFO[t].tone}>{t}</Badge>
            <p className="mt-2 font-display text-2xl font-bold">{rows.filter((r) => r.tag === t).length} items</p>
            <p className="mt-1 text-xs leading-snug text-brand-muted">{TAG_INFO[t].text}</p>
          </div>
        ))}
      </div>

      <Card>
        <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 scrollbar-thin">
            {["All", ...CATEGORIES].map((c) => (
              <button key={c} onClick={() => setCat(c)} className={cn("shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium", cat === c ? "bg-brand-ink text-white" : "bg-brand-cream text-brand-muted hover:text-brand-ink")}>{c}</button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            {soldOut > 0 && <Badge tone="red">{soldOut} sold out</Badge>}
            <div className="relative w-full lg:w-60">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
              <input className="input !py-2 pl-9" placeholder="Search menu…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[860px]">
            <thead className="border-y border-brand-beige/60 bg-brand-cream/60">
              <tr><th className="th">Item</th><th className="th text-right">Price</th><th className="th text-right">Cost to make</th><th className="th text-right">You keep</th><th className="th text-right">Sold (30 days)</th><th className="th">Label</th><th className="th">On menu?</th><th className="th" /></tr>
            </thead>
            <tbody className="divide-y divide-brand-beige/50">
              {filtered.map(({ m, cost, units, margin, tag }) => (
                <tr key={m.id} className={cn(!m.available && "bg-brand-cream/50")}>
                  <td className="td">
                    <p className="font-medium">{m.name} {m.bestseller && <span className="text-brand-red">★</span>}</p>
                    <p className="text-xs text-brand-muted">{m.category}</p>
                  </td>
                  <td className="td text-right font-semibold">{money(m.price)}</td>
                  <td className="td text-right text-brand-muted">{money(cost)}</td>
                  <td className="td text-right"><span className={cn("font-semibold", margin >= 0.7 ? "text-[#15803d]" : margin < 0.62 ? "text-[#B42318]" : "")}>{Math.round(margin * 100)}%</span></td>
                  <td className="td text-right">{num(units)}</td>
                  <td className="td"><Badge tone={TAG_INFO[tag].tone}>{tag}</Badge></td>
                  <td className="td">
                    <button disabled={!canEdit && s.session!.role !== "kitchen"} onClick={() => { s.toggleItem(m.id); s.toast(`${m.name} is now ${m.available ? "SOLD OUT" : "available"}`, m.available ? "warn" : "good"); }}
                      className={cn("relative inline-flex h-7 w-[92px] items-center rounded-full px-1 text-xs font-semibold transition", m.available ? "bg-[#EAF5EF] text-[#15803d]" : "bg-[#FDECEC] text-[#B42318]")}>
                      <span className={cn("absolute h-5 w-5 rounded-full shadow transition-all", m.available ? "left-[66px] bg-[#178A5B]" : "left-1 bg-brand-red")} />
                      <span className={cn("w-full", m.available ? "pr-6 text-left pl-1.5" : "pl-6 text-right pr-1.5")}>{m.available ? "Available" : "Sold out"}</span>
                    </button>
                  </td>
                  <td className="td">{canEdit && <button onClick={() => setEdit(m)} className="rounded-lg p-1.5 text-brand-muted hover:bg-brand-wheat hover:text-brand-ink" aria-label="Edit"><Pencil size={16} /></button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <EditItem item={edit} onClose={() => setEdit(null)} />
      <AddItem open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function EditItem({ item, onClose }: { item: MenuItem | null; onClose: () => void }) {
  const s = useStore();
  const [price, setPrice] = useState("");
  const [name, setName] = useState("");
  const recipe = item ? RECIPES[item.id] ?? [] : [];
  const cost = item ? itemFoodCost(item.id, s.ingredients) : 0;
  const p = Number(price || item?.price || 0);
  return (
    <Modal open={!!item} onClose={() => { setPrice(""); setName(""); onClose(); }} title={item ? `Edit — ${item.name}` : ""}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" onClick={() => {
        s.updateItem(item!.id, { price: p, name: name.trim() || item!.name });
        s.toast(`${name.trim() || item!.name} updated — new price ${money(p)}`);
        setPrice(""); setName(""); onClose();
      }}>Save</button></>}>
      {item && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Name</label><input className="input" defaultValue={item.name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className="label">Price (₹)</label><input className="input" inputMode="numeric" defaultValue={item.price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} /></div>
          </div>
          <div className="mt-4 rounded-2xl bg-brand-cream p-4">
            <p className="label">Recipe — used up automatically on every order</p>
            <ul className="space-y-1.5 text-sm">
              {recipe.map(([iid, q]) => {
                const ing = s.ingredients.find((i) => i.id === iid)!;
                return <li key={iid} className="flex justify-between"><span>{ing.name} <span className="text-brand-muted">· {fmtQty(q, ing.unit)}</span></span><span className="text-brand-muted">{money(ing.cost * q)}</span></li>;
              })}
            </ul>
            <div className="mt-3 flex justify-between border-t border-brand-beige pt-2 text-sm font-semibold"><span>Cost to make</span><span>{money(cost)}</span></div>
            <div className="flex justify-between text-sm font-semibold text-[#15803d]"><span>You keep per plate (before GST)</span><span>{money(p - cost)} · {p ? Math.round(((p - cost) / p) * 100) : 0}%</span></div>
          </div>
        </>
      )}
    </Modal>
  );
}

function AddItem({ open, onClose }: { open: boolean; onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  return (
    <Modal open={open} onClose={onClose} title="Add a new menu item"
      footer={<><button className="btn-ghost" onClick={onClose}>Cancel</button><button className="btn-primary" disabled={!name.trim() || !price} onClick={() => {
        s.addItem({ id: `new-${Date.now()}`, name: name.trim(), price: Number(price), category, available: true, popularity: 2 });
        s.toast(`${name} added to the menu`);
        setName(""); setPrice(""); onClose();
      }}>Add to menu</button></>}>
      <div className="space-y-3">
        <div><label className="label">Item name</label><input className="input" placeholder="e.g. Mango Cheesecake Waffle" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Price (₹)</label><input className="input" inputMode="numeric" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} /></div>
          <div><label className="label">Category</label>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
          </div>
        </div>
        <p className="text-xs text-brand-muted">After adding, you can link a recipe so stock is deducted automatically.</p>
      </div>
    </Modal>
  );
}
