/**
 * Links out of Datebyfate.
 *
 * ASTROLOGERS_DIRECT_URL is the page on AstrologersDirect where a member books a reader. It is set by
 * the owner and nothing is assumed about it: when it is unset there is no link and no button. If the
 * address contains the placeholder {names}, it is replaced with the names of the people in the chart
 * (URL-encoded, e.g. "Alex and Sam"); without the placeholder no detail of the chart is sent.
 */
export function astrologerLink(context?: { names?: string[] }): string | null {
  const base = process.env.ASTROLOGERS_DIRECT_URL?.trim();
  if (!base) return null;
  const names = (context?.names ?? []).map((n) => n.trim()).filter(Boolean).join(" and ");
  const url = base.replaceAll("{names}", encodeURIComponent(names));
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}
