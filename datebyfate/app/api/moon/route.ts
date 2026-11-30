import { NextResponse } from "next/server";
import { rateLimit } from "@/lib/server/auth";
import { moonDayView } from "@/lib/server/moon-day";

/**
 * The Moon's possible signs across a local birth day, for the birth form when the time is unknown.
 * Takes a date and the birthplace's zone and nothing about who is asking; the change time in the
 * answer is already written in the birthplace's clock time, so it reads the same in any browser.
 */
export async function GET(req: Request) {
  if (!(await rateLimit("moon", 240, 600_000))) return NextResponse.json({ error: "Too many lookups. Try again in a few minutes." }, { status: 429 });
  const params = new URL(req.url).searchParams;
  const date = params.get("date") ?? "";
  const t = Date.parse(date + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date || date < "1900-01-01" || t > Date.now() + 14 * 3_600_000)
    return NextResponse.json({ error: "Enter a real date between 1900 and today." }, { status: 400 });
  try {
    return NextResponse.json(moonDayView(date, params.get("tz")?.slice(0, 64) ?? ""), { headers: { "Cache-Control": "private, max-age=86400" } });
  } catch {
    return NextResponse.json({ error: "The Moon sign could not be worked out just now." }, { status: 500 });
  }
}
