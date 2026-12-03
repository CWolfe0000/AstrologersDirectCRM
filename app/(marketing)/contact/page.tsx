import type { Metadata } from "next";
import Link from "next/link";
import { Mail, BookOpen, PlayCircle, Compass, ShieldCheck, ArrowRight } from "lucide-react";
import { PageIntro } from "@/components/marketing/section";
import { ContactForm } from "@/components/marketing/forms";

export const metadata: Metadata = { title: "Contact & Support" };

const HELP = [
  { icon: Compass, title: "How It Works", body: "From a client’s first consultation to their tenth: how the pieces fit together.", href: "/how-it-works" },
  { icon: BookOpen, title: "Charts & Observations", body: "Chart techniques, house systems, orbs and private observations.", href: "/features#charts" },
  { icon: PlayCircle, title: "Recording & Delivery", body: "Recording modes, reading delivery and the client portal.", href: "/features#recording" },
  { icon: ShieldCheck, title: "Privacy & Security", body: "Who sees what, two-factor authentication and data export.", href: "/legal/privacy" },
];

export default function ContactPage() {
  return (
    <>
      <PageIntro eyebrow="Contact & Support" title="We’d Love to Hear from You." body="Questions about AstrologersDirect or the beta? Send us a note, and we’ll reply within two working days." />
      {/* One centered column: the form, then the email address beneath it. */}
      <section className="container py-16 md:py-20">
        <div className="mx-auto max-w-2xl">
          <ContactForm />
          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-[14px] text-muted">
            <Mail className="size-4 text-accent" aria-hidden />
            Prefer email? <a href="mailto:hello@astrologersdirect.com" className="font-medium text-accent hover:underline">hello@astrologersdirect.com</a>
          </p>
        </div>
      </section>

      <section id="help" className="scroll-mt-20 border-t border-line bg-surface">
        <div className="container py-16 md:py-24">
          <div className="text-center">
            <p className="eyebrow mb-3 text-accent">Help</p>
            <h2 className="font-serif text-[32px] leading-tight text-ink md:text-[40px]">Support Resources</h2>
            <p className="mx-auto mt-3 max-w-xl text-pretty text-[15px] text-muted">Beta practitioners can also reply to any of our emails: a real person reads every one.</p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {HELP.map((h) => (
              <Link key={h.title} href={h.href} className="group flex flex-col rounded-xl border border-line bg-canvas/40 p-5 transition-colors hover:border-line-strong hover:bg-surface [&_p]:text-left">
                <h.icon className="size-5 text-accent" />
                <p className="mt-4 text-[15px] font-semibold text-ink">{h.title}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{h.body}</p>
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-[13px] font-medium text-accent">
                  Read More <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
