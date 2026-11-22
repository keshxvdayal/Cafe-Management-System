// Browser-side helper: asks our /api/ai route (which talks to Gemini).
// Returns null if Gemini isn't set up or fails, so callers can fall back to the built-in answers.
export async function askGemini(payload: Record<string, unknown>): Promise<string | null> {
  try {
    const res = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    if (!res.ok) return null;
    const j = await res.json();
    return typeof j.text === "string" && j.text ? j.text : null;
  } catch {
    return null;
  }
}
