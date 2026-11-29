# Wafflesome HQ — Café Management Prototype

A clickable prototype by **Brioways** for **Wafflesome Cafe LLP**: one place to run all 7 outlets.
Uses the Wafflesome brand (red `#C43531`, cream `#FAF7F2`, Playfair Display + Poppins + Dancing Script, official logos).

## Run locally

```bash
npm install
cp .env.example .env.local   # then paste your Gemini API key into .env.local
npm run dev        # http://localhost:3000
```

## Deploy to Vercel

1. Push this folder to a GitHub repo (or run `npx vercel` from this folder).
2. In Vercel, **Add New → Project → import the repo**. Framework is auto-detected as **Next.js**.
3. Under **Environment Variables**, add `GEMINI_API_KEY` (from https://aistudio.google.com/apikey). Optional: `GEMINI_MODEL` (default `gemini-2.5-flash`).
4. Click **Deploy**.

If the repo contains other folders, set **Root Directory** to `wafflesome-hq`.

## Demo logins

| Role | Person | PIN | Lands on |
|---|---|---|---|
| Owner | Owner | 1111 | Dashboard (everything) |
| Outlet Manager | Rohit Sharma | 2222 | Dashboard |
| Cashier | Imran Khan | 3333 | Take Order |
| Kitchen | Manoj Singh | 4444 | Kitchen Screen |
| Waiter | Ankit Negi | 5555 | Take Order (phone-friendly) |

The PIN can be left empty in the demo.

## What's inside

- **Dashboard**: today's sales, money spent, profit and orders; sales by hour; cash/UPI/card split; 30-day trend; best sellers; stock alerts; AI suggestions.
- **Take Order (POS)**: table map, move an order to another table, menu, quick or typed notes for the kitchen, loyalty customers, bill with GST, discounts, UPI QR, cash change, printable receipt.
- **Kitchen Screen**: live tickets with timers (New → Cooking → Ready); late orders turn red; chime on new orders (can be muted).
- **Orders & Bills**: every bill today; search by bill, table, item or guest; cancel with a required reason (who, when and why are saved and exported); Excel export.
- **Cash Counter**: expected cash vs counted notes; day-end closing history.
- **Menu & Prices**: recipe-based cost and margin per item; Star / Hidden gem / Rethink labels; sold-out toggle.
- **Stock**: stock is used up automatically from recipes on every order; days-left estimate; one-click re-order (purchase orders by vendor); wastage log.
- **Expenses**: categories, daily chart, where the money went, Excel export.
- **Vendors**: bills, part/full payments, overdue dues.
- **Staff**: one-tap attendance, shifts, 30-day grid, salary with late cuts and advances.
- **Customers**: loyalty tiers and points, people who stopped visiting, birthdays, WhatsApp offers, reviews with AI-drafted replies.
- **Reports**: plain-English profit & loss, busiest weekdays, channel mix, top and slowest items, outlet-wise profit.
- **All Outlets**: compare all 7 outlets.
- **AI Assistant**: ask questions (English/Hinglish), suggestions, tomorrow's forecast and prep list.
- **Logins & Access**: role permissions matrix; reset demo data.
- **Search anywhere (⌘K / Ctrl+K)**: jump to any page, open a table, find a bill by number or a customer by name/phone, or start a takeaway/Zomato/Swiggy order. Only shows what the logged-in role can access.
- **Shortcuts on Take Order**: press `/` to search the menu, `Enter` adds the first match, `Esc` clears.

## Notes on the prototype

- **GK-1 Flagship is fully live**: orders, kitchen, stock and billing all work and affect each other. The other 6 outlets show generated sample numbers.
- Data is generated from a fixed seed and saved in the browser (localStorage). Each viewer has their own copy. *Logins & Access → Reset demo data* starts fresh.
- The business day runs 5 AM to 5 AM (the café is open 10 AM to 1 AM). Before 11 AM the demo shows the previous day so it never looks empty.
- **AI Assistant chat** and **review reply drafts** use Google Gemini. The app sends Gemini a plain-text summary of the live data with each question (`buildDataSnapshot` in `lib/ai.ts`), via the server route `app/api/ai/route.ts`, so the key never reaches the browser. If no key is set or Gemini fails, it falls back to the built-in rule-based answers. The suggestion cards are still rule-based.

## Tech

Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS 3 · Recharts · Zustand · lucide-react. Static pages plus one server route (`/api/ai`) for Gemini; needs `GEMINI_API_KEY`.

Code map: `lib/data.ts` (seed data), `lib/store.ts` (state and actions), `lib/metrics.ts` (numbers), `lib/ai.ts` (insights and chat), `app/(app)/*` (pages), `components/*` (UI).
