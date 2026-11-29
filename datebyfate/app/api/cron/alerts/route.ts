import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { runAlerts } from "@/lib/server/alerts";
import { sha256 } from "@/lib/server/crypto";
import { env } from "@/lib/server/env";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** The daily alert run. Vercel Cron calls this with `Authorization: Bearer <CRON_SECRET>` (vercel.json). */
export async function GET(req: Request) {
  if (!env.cronSecret) return NextResponse.json({ error: "Alerts are not configured." }, { status: 503 });
  const given = req.headers.get("authorization") ?? "";
  // Compared as hashes, so that neither the length nor the timing says anything about the secret.
  if (!timingSafeEqual(Buffer.from(sha256(given)), Buffer.from(sha256(`Bearer ${env.cronSecret}`)))) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  try {
    return NextResponse.json(await runAlerts(new Date()));
  } catch (e) {
    console.error("Alert run failed", e);
    return NextResponse.json({ error: "Alert run failed." }, { status: 500 });
  }
}
