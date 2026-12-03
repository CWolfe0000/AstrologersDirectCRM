import type { Metadata, Viewport } from "next";
import "@fontsource/dm-serif-display/400.css";
import "@fontsource/dm-serif-display/400-italic.css";
import "@fontsource-variable/inter";
import "./globals.css";
import { StoreHydrator } from "@/lib/store";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { UpdateNotice } from "@/components/app/update-notice";
import { ErrorReporter } from "@/components/app/error-reporter";
import { SITE_URL } from "@/lib/site";

const OG_DESCRIPTION = "Clients, charts, timing, booking and readings in one professional workspace for astrologers.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL || "https://astrologersdirect.com"),
  title: { default: "AstrologersDirect — Your Practice. Connected.", template: "%s · AstrologersDirect" },
  description:
    "Practice management and professional chart software for astrologers. Clients, charts, consultations, observations and reading delivery in one connected workspace.",
  applicationName: "AstrologersDirect",
  appleWebApp: { capable: true, title: "AstrologersDirect", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
  openGraph: {
    type: "website",
    siteName: "AstrologersDirect",
    title: "AstrologersDirect: Better Tools. Stronger Client Relationships.",
    description: OG_DESCRIPTION,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "AstrologersDirect: Better Tools. Stronger Client Relationships." }],
  },
  twitter: {
    card: "summary_large_image",
    title: "AstrologersDirect: Better Tools. Stronger Client Relationships.",
    description: OG_DESCRIPTION,
    images: ["/og.png"],
  },
};

export const viewport: Viewport = { themeColor: "#29272B", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <StoreHydrator />
        <ServiceWorkerRegister />
        {children}
        <UpdateNotice />
        <ErrorReporter />
      </body>
    </html>
  );
}
