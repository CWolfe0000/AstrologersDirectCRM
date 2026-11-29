import { NextResponse } from "next/server";
import { buildCalendar } from "@/lib/ics";
import { calendarEvents } from "@/lib/server/alerts";
import { getUser } from "@/lib/server/auth";
import { loadContext } from "@/lib/server/readings";
import { timelineFor } from "@/lib/server/timeline";

export const dynamic = "force-dynamic";

/**
 * The calendar export: romance windows and the exact dates of romance transits for the next 12
 * months, as an .ics file. `?who=<person id>` gives the calendar of someone in the member's People list.
 */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in to download your calendar." }, { status: 401 });
  if (!user.premium) return NextResponse.json({ error: "The calendar export is for subscribers." }, { status: 403 });
  const { self, matches, exes } = await loadContext(user.id);
  if (!self) return NextResponse.json({ error: "Add your own birth details first." }, { status: 404 });
  const who = new URL(req.url).searchParams.get("who");
  const person = who && who !== self.id ? [...matches, ...exes].find((p) => p.id === who) : self;
  if (!person) return NextResponse.json({ error: "That person is not in your People list." }, { status: 404 });

  const now = new Date();
  const timeline = timelineFor(person.chart, Date.parse(person.chart.utc), { from: now, months: 12 });
  const other = person === self ? undefined : person.name;
  const text = buildCalendar({ name: other ? `Datebyfate: ${other}` : "Datebyfate", now, events: calendarEvents(timeline, { key: person.id, from: now, name: other }) });
  return new NextResponse(text, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="datebyfate.ics"', "Cache-Control": "private, no-store" },
  });
}
