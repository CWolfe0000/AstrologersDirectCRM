"use client";

import * as React from "react";
import QRCode from "qrcode";
import { Copy, Download, ExternalLink } from "lucide-react";
import { useStore } from "@/lib/store";
import { pageBase } from "@/lib/site";
import { Button } from "@/components/ui/button";

/**
 * The astrologer's link in bio: their short page address, Copy, a QR code for
 * print, and where to put it. Copying ticks "Share your page" on the dashboard.
 */
export function LinkInBio({ slug, live = true, compact }: { slug: string; live?: boolean; compact?: boolean }) {
  const toast = useStore((s) => s.toast);
  const update = useStore((s) => s.updatePractitioner);
  const checklist = useStore((s) => s.practitioner.checklist);
  const url = `${pageBase()}/${slug}`;
  const shown = url.replace(/^https?:\/\//, "");
  const [qr, setQr] = React.useState<string | null>(null);
  React.useEffect(() => {
    QRCode.toDataURL(url, { margin: 1, width: 480, color: { dark: "#29272B", light: "#FFFFFF" } }).then(setQr, () => setQr(null));
  }, [url]);
  const copy = async () => {
    await navigator.clipboard?.writeText(url).catch(() => {});
    if (!checklist?.shared) update({ checklist: { ...checklist, shared: true } });
    toast("Link Copied", `${shown}: paste it into your bio.`, "success");
  };
  return (
    <div className="flex flex-col gap-5 sm:flex-row">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-muted">Your Link in Bio</p>
        <p className="mt-1 break-all font-serif text-[24px] leading-tight text-ink" data-testid="bio-link">{shown}</p>
        {!live && <p className="mt-1 text-[12.5px] text-warn">Turn on Accept Online Bookings so the link opens your page.</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => void copy()}><Copy /> Copy Link</Button>
          <a href={url} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-ink hover:bg-canvas-2"><ExternalLink className="size-4" /> View Page</a>
          {qr && <a href={qr} download={`${slug}-qr-code.png`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-3 text-[13px] font-medium text-ink hover:bg-canvas-2"><Download className="size-4" /> QR Code</a>}
        </div>
        {!compact && (
          <ul className="mt-4 space-y-1 text-[13px] text-ink-3">
            <li><span className="font-medium text-ink">Instagram:</span> Edit Profile › Links › Add External Link.</li>
            <li><span className="font-medium text-ink">TikTok, YouTube, Facebook, Threads:</span> the website field on your profile.</li>
            <li><span className="font-medium text-ink">Linktree or similar:</span> make it your first link, labeled “Book a Reading”.</li>
            <li><span className="font-medium text-ink">Everywhere else:</span> your email signature, website and business cards (the QR code works in print).</li>
          </ul>
        )}
      </div>
      {qr && !compact && <img src={qr} alt={`QR code for ${shown}`} className="size-36 shrink-0 self-start rounded-lg border border-line bg-white p-1.5" />}
    </div>
  );
}
