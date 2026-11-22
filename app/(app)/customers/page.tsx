"use client";

import { Cake, MessageCircle, Search, Sparkles, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { askGemini } from "@/lib/gemini";
import { useNow } from "@/components/AppShell";
import { Badge, Card, HowItHelps, Modal, PageHeader, Segmented, Stat } from "@/components/ui";
import { DAY } from "@/lib/data";
import { useStore } from "@/lib/store";
import type { Customer, Review } from "@/lib/types";
import { agoLabel, cn, dateOf, money } from "@/lib/utils";

function Stars({ n }: { n: number }) {
  return <span className="inline-flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} className={i <= n ? "fill-[#C98A12] text-[#C98A12]" : "text-brand-beige"} />)}</span>;
}

function draftReply(r: Review) {
  const first = r.customer.split(" ")[0];
  if (r.rating >= 4) return `Thank you so much, ${first}! We're thrilled you enjoyed it. See you again soon for another round of hot, crispy waffles. — Team Wafflesome ♥`;
  if (r.rating === 3) return `Hi ${first}, thank you for the honest feedback. We're sorry we fell short this time — we've shared this with the outlet team. Please DM us; your next coffee is on us. — Team Wafflesome`;
  return `Hi ${first}, we're really sorry about this. That's not the Wafflesome experience we want for you. We've raised it with the kitchen and packaging team today. Please DM us your order details so we can make it right. — Team Wafflesome`;
}

/** Shows the quick template at once, then swaps in Gemini's personalised draft when it arrives. */
function ReplyBox({ review }: { review: Review }) {
  const [text, setText] = useState(() => draftReply(review));
  const [writing, setWriting] = useState(true);
  const edited = useRef(false);
  useEffect(() => {
    let live = true;
    askGemini({ mode: "review", review: { customer: review.customer, rating: review.rating, source: review.source, text: review.text } }).then((t) => {
      if (live && t && !edited.current) setText(t);
      if (live) setWriting(false);
    });
    return () => { live = false; };
  }, [review]);
  return (
    <div className="relative">
      <textarea className="input min-h-[120px]" value={text} onChange={(e) => { edited.current = true; setText(e.target.value); }} />
      {writing && <span className="absolute bottom-3 right-3 text-xs text-brand-muted">AI is writing…</span>}
    </div>
  );
}

export default function Customers() {
  const s = useStore();
  const now = useNow();
  const [tab, setTab] = useState<"members" | "reviews">("members");
  const [filter, setFilter] = useState<"all" | "gold" | "missing" | "birthday">("all");
  const [q, setQ] = useState("");
  const [replying, setReplying] = useState<Review | null>(null);
  const [offerFor, setOfferFor] = useState<Customer[] | null>(null);

  const month = String(new Date(now).getMonth() + 1).padStart(2, "0");
  const missing = (c: Customer) => now - c.lastVisit > 30 * DAY;
  const bday = (c: Customer) => c.birthday.startsWith(month);
  const list = s.customers
    .filter((c) => filter === "all" || (filter === "gold" && c.tier === "Gold") || (filter === "missing" && missing(c)) || (filter === "birthday" && bday(c)))
    .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()) || c.phone.includes(q))
    .sort((a, b) => b.spend - a.spend);
  const avg = s.reviews.reduce((a, r) => a + r.rating, 0) / s.reviews.length;
  const repeat = s.customers.filter((c) => c.visits > 1).length / s.customers.length;

  return (
    <div>
      <PageHeader title="Customers" subtitle="Your regulars, their loyalty points, birthdays and reviews from Google, Zomato and Swiggy — all in one list." />
      <HowItHelps>Customers earn 1 point for every ₹20 spent. You can see who hasn&apos;t visited in a while and send them an offer on WhatsApp in one tap.</HowItHelps>

      <div className="mb-5 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Stat label="Loyalty members" value={s.customers.length} hint={`${s.customers.filter((c) => c.tier === "Gold").length} Gold · ${s.customers.filter((c) => c.tier === "Silver").length} Silver`} />
        <Stat label="Come back again" value={`${Math.round(repeat * 100)}%`} hint="customers with 2+ visits" />
        <Stat label="Average rating" value={<span className="flex items-center gap-2">{avg.toFixed(1)} <Star size={22} className="fill-[#C98A12] text-[#C98A12]" /></span>} hint={`${s.reviews.length} recent reviews`} />
        <Stat label="Need a reply" value={s.reviews.filter((r) => !r.replied).length} tone={s.reviews.some((r) => !r.replied && r.rating <= 3) ? "red" : "default"} hint="reviews waiting" />
      </div>

      <Segmented className="mb-4" value={tab} onChange={setTab} options={[{ value: "members", label: "Loyalty members" }, { value: "reviews", label: `Reviews (${s.reviews.filter((r) => !r.replied).length} new)` }]} />

      {tab === "members" ? (
        <Card>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <Segmented value={filter} onChange={setFilter} options={[
              { value: "all", label: "All" }, { value: "gold", label: "Gold" },
              { value: "missing", label: `Missing 30+ days (${s.customers.filter(missing).length})` },
              { value: "birthday", label: `Birthdays this month (${s.customers.filter(bday).length})` },
            ]} />
            <div className="flex gap-2">
              {(filter === "missing" || filter === "birthday") && list.length > 0 && (
                <button className="btn-primary shrink-0" onClick={() => setOfferFor(list)}><MessageCircle size={16} /> Send offer to {list.length}</button>
              )}
              <div className="relative lg:w-56">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
                <input className="input !py-2 pl-9" placeholder="Name or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            </div>
          </div>
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-y border-brand-beige/60 bg-brand-cream/60"><tr><th className="th">Customer</th><th className="th">Level</th><th className="th text-center">Visits</th><th className="th text-right">Total spent</th><th className="th text-right">Points</th><th className="th">Favourite</th><th className="th">Last visit</th><th className="th" /></tr></thead>
              <tbody className="divide-y divide-brand-beige/50">
                {list.map((c) => (
                  <tr key={c.id}>
                    <td className="td"><p className="flex items-center gap-1.5 font-medium">{c.name} {bday(c) && <Cake size={14} className="text-brand-red" />}</p><p className="text-xs text-brand-muted">{c.phone}</p></td>
                    <td className="td"><Badge tone={c.tier === "Gold" ? "amber" : c.tier === "Silver" ? "gray" : "brown"}>{c.tier}</Badge></td>
                    <td className="td text-center">{c.visits}</td>
                    <td className="td text-right font-semibold">{money(c.spend)}</td>
                    <td className="td text-right">{Math.max(0, c.points)}</td>
                    <td className="td max-w-[180px] truncate text-sm text-brand-muted">{c.favourite}</td>
                    <td className="td">{missing(c) ? <Badge tone="red">{agoLabel(c.lastVisit, now)}</Badge> : <span className="text-sm text-brand-muted">{agoLabel(c.lastVisit, now)}</span>}</td>
                    <td className="td"><button onClick={() => setOfferFor([c])} className="rounded-lg p-1.5 text-[#15803d] hover:bg-[#EAF5EF]" title="Send WhatsApp offer"><MessageCircle size={16} /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {s.reviews.map((r) => (
            <div key={r.id} className={cn("card p-5", !r.replied && r.rating <= 3 && "border-brand-red/40")}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.customer}</p>
                  <p className="mt-0.5 flex items-center gap-2 text-xs text-brand-muted"><Stars n={r.rating} /> {r.source} · {dateOf(r.date)}</p>
                </div>
                {r.replied ? <Badge tone="green">Replied</Badge> : <button onClick={() => setReplying(r)} className="btn-primary !px-3 !py-1.5 text-xs">Reply</button>}
              </div>
              <p className="mt-3 text-sm leading-relaxed text-brand-ink/90">&ldquo;{r.text}&rdquo;</p>
            </div>
          ))}
        </div>
      )}

      <Modal open={!!replying} onClose={() => setReplying(null)} title="Reply to review"
        footer={<><button className="btn-ghost" onClick={() => setReplying(null)}>Cancel</button><button className="btn-primary" onClick={() => { s.replyReview(replying!.id); s.toast(`Reply posted on ${replying!.source}`); setReplying(null); }}>Post reply</button></>}>
        {replying && (
          <>
            <div className="rounded-2xl bg-brand-cream p-4 text-sm"><Stars n={replying.rating} /><p className="mt-1">&ldquo;{replying.text}&rdquo;</p></div>
            <p className="label mt-4 flex items-center gap-1.5"><Sparkles size={13} className="text-brand-red" /> AI-drafted reply — edit if you like</p>
            <ReplyBox review={replying} />
          </>
        )}
      </Modal>

      <Modal open={!!offerFor} onClose={() => setOfferFor(null)} title="Send WhatsApp offer"
        footer={<><button className="btn-ghost" onClick={() => setOfferFor(null)}>Cancel</button><button className="btn-primary" onClick={() => { s.toast(`Offer sent to ${offerFor!.length} customer${offerFor!.length > 1 ? "s" : ""} on WhatsApp`); setOfferFor(null); }}><MessageCircle size={16} /> Send to {offerFor?.length}</button></>}>
        <div className="rounded-2xl bg-[#ECE5DD] p-4">
          <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-sm bg-[#DCF8C6] p-3 text-sm shadow-sm">
            Hi {offerFor?.length === 1 ? offerFor[0].name.split(" ")[0] : "{name}"}! 🧇 We miss you at Wafflesome. Here&apos;s a <b>free coffee with any waffle</b> this week — just show this message. Valid till {dateOf(now + 7 * DAY)}. See you soon! ♥
          </div>
        </div>
        <p className="mt-3 text-xs text-brand-muted">In the live version this goes out through the WhatsApp Business API.</p>
      </Modal>
    </div>
  );
}
