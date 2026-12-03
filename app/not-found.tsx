import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Wordmark } from "@/components/ui/misc";

export const metadata: Metadata = { title: "Page Not Found", robots: { index: false } };

/** Branded 404 for every host: the website, the app and short links. */
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <header className="container flex h-16 items-center">
        <Link href="/" aria-label="AstrologersDirect home">
          <Wordmark />
        </Link>
      </header>
      <main id="main" className="container flex flex-1 flex-col items-center justify-center py-20 text-center">
        <p className="text-[13px] font-medium uppercase tracking-[0.18em] text-accent">404</p>
        <h1 className="mt-4 max-w-2xl text-balance font-serif text-4xl leading-tight text-ink md:text-5xl">
          This Page Isn’t in Our Chart
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-muted">
          The link may be old, or the page may have moved. Here are a few good places to pick up from.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <ButtonLink href="/">Go to the Home Page</ButtonLink>
          <ButtonLink href="/features" variant="secondary">See Features</ButtonLink>
          <ButtonLink href="/contact" variant="ghost">Contact Us</ButtonLink>
        </div>
      </main>
    </div>
  );
}
