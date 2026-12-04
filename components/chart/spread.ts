import { norm } from "@/lib/astro";

/**
 * Where to draw each planet's label so crowded planets don't overlap, without
 * ever moving a label out of its own house: a planet just past a cusp is drawn
 * past that cusp. Within a house, labels sit as near their true positions as
 * the spacing allows and close up when the house is crowded.
 */
export function spreadInHouses(items: { key: string; lon: number }[], cusps: number[], minSep: number): Record<string, number> {
  if (cusps.length !== 12) return Object.fromEntries(items.map((i) => [i.key, norm(i.lon)]));
  const out: Record<string, number> = {};
  for (let h = 0; h < 12; h++) {
    const start = cusps[h]!;
    const width = norm(cusps[(h + 1) % 12]! - start) || 360;
    const inHouse = items
      .map((i) => ({ key: i.key, off: norm(i.lon - start) }))
      .filter((i) => i.off < width && houseOf(i.off + start, cusps) === h)
      .sort((a, b) => a.off - b.off);
    const n = inHouse.length;
    if (!n) continue;
    // Keep clear of the cusp lines, and close up if the house can't fit the usual spacing.
    const margin = Math.min(2.5, width / (2 * n));
    const lo = margin, hi = width - margin;
    const sep = n > 1 ? Math.min(minSep, (hi - lo) / (n - 1)) : 0;
    const pos = inHouse.map((i) => Math.min(hi, Math.max(lo, i.off)));
    // Ease neighbors apart around their midpoint, then settle against the house's edges.
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let k = 0; k < n - 1; k++) {
        const d = pos[k + 1]! - pos[k]!;
        if (d < sep - 1e-9) { pos[k]! -= (sep - d) / 2; pos[k + 1]! += (sep - d) / 2; moved = true; }
      }
      if (!moved) break;
    }
    pos[0] = Math.max(lo, pos[0]!);
    for (let k = 1; k < n; k++) pos[k] = Math.max(pos[k]!, pos[k - 1]! + sep);
    pos[n - 1] = Math.min(hi, pos[n - 1]!);
    for (let k = n - 2; k >= 0; k--) pos[k] = Math.min(pos[k]!, pos[k + 1]! - sep);
    inHouse.forEach((i, k) => { out[i.key] = norm(start + pos[k]!); });
  }
  for (const i of items) if (!(i.key in out)) out[i.key] = norm(i.lon);
  return out;
}

function houseOf(lon: number, cusps: number[]) {
  for (let h = 0; h < 12; h++) {
    const start = cusps[h]!, width = norm(cusps[(h + 1) % 12]! - start);
    if (norm(lon - start) < width) return h;
  }
  return 0;
}
