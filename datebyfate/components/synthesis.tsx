import type { Synthesis } from "@/lib/reading/synthesis";

/** The short version: what runs this chart or this pair, ranked, before any card is read. */
export function SynthesisCard({ synthesis, eyebrow, aside }: { synthesis: Synthesis; eyebrow: string; aside?: React.ReactNode }) {
  return (
    <section className="card border-accent/20">
      <p className="eyebrow !text-accent">{eyebrow}</p>
      <h2 className="mt-1 text-[26px] leading-tight">{synthesis.headline}</h2>
      <div className={aside ? "mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] lg:items-start" : "mt-3"}>
        <div className="space-y-3 text-[15px] leading-relaxed text-ink-2">
          {synthesis.paragraphs.map((p) => <p key={p}>{p}</p>)}
        </div>
        {aside && <div>{aside}</div>}
      </div>
      <ol className="mt-5 grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {synthesis.factors.map((f) => (
          <li key={f.rank + f.title} className="rounded-lg border border-line bg-canvas px-4 py-3">
            <p className="flex items-baseline gap-2">
              <span className="font-display text-[20px] leading-none text-accent">{f.rank}</span>
              <span className="heading font-semibold text-ink">{f.title}</span>
            </p>
            <p className="mt-1.5 text-[13.5px] text-ink-2">{f.body}</p>
            <p className="mt-2 text-[12px] text-muted">{f.why}</p>
          </li>
        ))}
      </ol>
      {synthesis.notes.map((n) => <p key={n} className="mt-3 text-[12.5px] text-muted">{n}</p>)}
    </section>
  );
}
