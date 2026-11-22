// Server-side bridge to Google Gemini. The API key stays on the server (never sent to the browser).
// Set GEMINI_API_KEY in .env.local (local) or in Vercel → Project → Settings → Environment Variables.
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

interface ChatTurn { from: "you" | "ai"; text: string }
interface Body {
  mode: "chat" | "review";
  question?: string;
  history?: ChatTurn[];
  data?: string;
  review?: { customer: string; rating: number; source: string; text: string };
}

const CHAT_RULES = `You are "Wafflesome AI", the assistant inside Wafflesome HQ, the café management app for Wafflesome — a gourmet waffle chain in Delhi with 7 outlets.
You talk to owners, outlet managers, cashiers and kitchen staff. Most are not technical.

Rules:
- Answer ONLY from the live data below. If the data doesn't have the answer, say so plainly and suggest which page of the app to check. The app's pages are exactly: Dashboard, Take Order, Kitchen Screen, Orders & Bills, Cash Counter, Menu & Prices, Stock, Expenses, Vendors, Staff, Customers, Reports, All Outlets, AI Assistant, Logins & Access. Never name any other page.
- Keep answers short and practical: a one-line answer first, then up to 6 bullet points ("• ") if useful. No markdown headings, tables or bold.
- Use ₹ and Indian number style exactly as the data shows. Never invent numbers.
- If the question is in Hinglish or Hindi, reply in the same simple Hinglish.
- When useful, end with one clear action the person can take today.

LIVE DATA:
`;

const REVIEW_RULES = `You write replies to customer reviews for Wafflesome, a gourmet waffle café chain in Delhi.
Write a warm, human, polite reply in 2–3 short sentences. Use the customer's first name. For 4–5★ thank them; for 3★ or less apologise sincerely, mention the specific problem they raised, and invite them to DM the order details so the team can make it right. No hashtags, no quotes around the reply. Sign off as "— Team Wafflesome".`;

export async function POST(req: Request) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return NextResponse.json({ error: "GEMINI_API_KEY is not set" }, { status: 503 });

  let body: Body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Bad request" }, { status: 400 }); }

  let system: string;
  let contents: { role: "user" | "model"; parts: { text: string }[] }[];

  if (body.mode === "review" && body.review) {
    const r = body.review;
    system = REVIEW_RULES;
    contents = [{ role: "user", parts: [{ text: `${r.rating}★ review by ${r.customer} on ${r.source}:\n"${r.text}"` }] }];
  } else if (body.mode === "chat" && body.question?.trim()) {
    system = CHAT_RULES + (body.data ?? "(no data)").slice(0, 60_000);
    const past = (body.history ?? []).slice(-10).map((m) => ({ role: m.from === "you" ? ("user" as const) : ("model" as const), parts: [{ text: m.text }] }));
    // Gemini expects the conversation to start with a user turn.
    while (past.length && past[0].role === "model") past.shift();
    contents = [...past, { role: "user", parts: [{ text: body.question.slice(0, 2000) }] }];
  } else {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  try {
    // Key goes in the query string: newer "AQ." style keys get a 404 when sent as a header.
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(key)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
        generationConfig: { temperature: body.mode === "review" ? 0.8 : 0.3, maxOutputTokens: 800 },
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      console.error("Gemini error", res.status, json?.error?.message);
      return NextResponse.json({ error: json?.error?.message ?? "Gemini request failed" }, { status: 502 });
    }
    const text: string = (json?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("").trim();
    if (!text) return NextResponse.json({ error: "Empty answer" }, { status: 502 });
    return NextResponse.json({ text });
  } catch (e) {
    console.error("Gemini fetch failed", e);
    return NextResponse.json({ error: "Could not reach Gemini" }, { status: 502 });
  }
}
