import type { Fated } from "@/lib/reading/scores";

const KIND_LABEL: Record<Fated["signatures"][number]["kind"], string> = { vertex: "Vertex · Recognition", "south-node": "South Node · Familiarity", "north-node": "North Node · A Turning Point", pluto: "Pluto · Intensity" };

/**
 * The Fated card: the close contacts from the Vertex, the lunar nodes and Pluto between two
 * charts, each with its orb and one sentence of meaning. It stands outside the compatibility
 * scores, and says so.
 */
export function FatedCard({ fated, className = "" }: { fated: Fated; className?: string }) {
  return (
    <article className={`card ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-[20px] leading-snug">Fated</h3>
          <p className="mt-1 text-[13.5px] text-muted">{fated.subtitle}</p>
        </div>
        <span className={`chip whitespace-nowrap ${fated.signatures.length ? "bg-accent-50 text-accent" : "bg-canvas-2 text-ink-2"}`}>{fated.label}</span>
      </div>
      <p className="mt-3 text-ink-2">Close Vertex contacts can describe a sense of recognition, South Node contacts can suggest familiarity, and North Node contacts can suggest a turning point. Tight Pluto contacts add context about intensity. The nodes are the true nodes, the same position the chart wheel draws. {fated.summary}</p>
      {fated.signatures.length > 0 && (
        <ul className="mt-4 grid gap-3 border-t border-line pt-4 lg:grid-cols-2">
          {fated.signatures.map((s) => (
            <li key={s.title} className="rounded-xl border border-line bg-canvas p-3.5">
              <p className="text-[11.5px] font-medium uppercase tracking-wider text-muted">{KIND_LABEL[s.kind]}</p>
              <h4 className="mt-1 text-[15.5px] leading-snug">{s.title}</h4>
              <p className="mt-1.5 text-[13.5px] text-ink-2">{s.meaning}</p>
              <p className="mt-2 text-[11.5px] font-medium uppercase tracking-wider text-muted">{s.basis}</p>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
