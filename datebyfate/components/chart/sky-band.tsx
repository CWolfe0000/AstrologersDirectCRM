import type { ReactNode } from "react";

export interface SkyBandProps {
  /** The picture: normally `<ChartWheel tone="dark" … />`. */
  wheel: ReactNode;
  /** The headline side: eyebrow, heading, chips, a line of text. Pale text is set for you. */
  children: ReactNode;
  /** Which side the wheel sits on from tablet width up. On a phone the wheel always comes first, above the text. Default "left". */
  side?: "left" | "right";
  /** True runs the band edge to edge with square corners (give it a full-width parent); false is a rounded panel. Default false. */
  bleed?: boolean;
  /** A caption under the wheel, such as whose chart it is. */
  caption?: ReactNode;
  className?: string;
}

/**
 * A dark band, the night sky, holding a chart wheel beside a headline. Two columns from tablet
 * width; on a phone the wheel sits on top at a comfortable size and nothing scrolls sideways.
 */
export function SkyBand({ wheel, children, side = "left", bleed = false, caption, className = "" }: SkyBandProps) {
  return (
    <section className={`sky-band ${bleed ? "" : "rounded-2xl"} ${className}`}>
      <div className={`grid items-center gap-x-10 gap-y-6 px-5 py-6 sm:px-8 sm:py-8 md:grid-cols-2 ${bleed ? "container" : ""}`}>
        <figure className={`mx-auto w-full max-w-[21rem] md:max-w-[26rem] ${side === "right" ? "md:order-2" : ""}`}>
          {wheel}
          {caption && <figcaption className="mt-2 text-center text-[12px] text-cream/60">{caption}</figcaption>}
        </figure>
        <div className="min-w-0 text-cream [&_p]:text-cream/85">{children}</div>
      </div>
    </section>
  );
}
