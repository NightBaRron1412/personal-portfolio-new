import "./globals.css";
import { Instrument_Serif, Inter, JetBrains_Mono } from "next/font/google";
import type { Metadata, Viewport } from "next/types";
import { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { isAnalyticsEnabled, isSpeedInsightsEnabled } from "@/lib/analytics";
import { profile } from "@/data/profile";
import { Providers } from "./providers";
import { StructuredData } from "./components/structured-data";
import { SiteHeader } from "./components/site-header";
import { Footer } from "./components/footer";

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-serif",
  display: "swap"
});
const sans = Inter({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
// Labels and figures only: not worth competing with the serif for early bandwidth.
const mono = JetBrains_Mono({ subsets: ["latin"], weight: "400", variable: "--font-mono", display: "swap", preload: false });

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0d" },
    { media: "(prefers-color-scheme: light)", color: "#f2efe8" }
  ]
};

const siteUrl = process.env.SITE_URL || "https://www.amirshetaia.com";
const title = "Amir Shetaia · Software engineer, GPU drivers at AMD";
const description =
  "Amir Shetaia writes Linux GPU drivers for ROCm at AMD. Previously: a deterministic sparse solver at Huawei and reproducible LLM log parsing at Queen's University (EASE 2026).";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: title, template: "%s · Amir Shetaia" },
  description,
  applicationName: profile.name,
  authors: [{ name: profile.name, url: siteUrl }],
  creator: profile.name,
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  openGraph: {
    type: "profile",
    locale: "en_US",
    url: siteUrl,
    siteName: profile.name,
    title,
    description,
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Amir Shetaia: I make machines behave the same way twice" }]
  },
  twitter: { card: "summary_large_image", title, description, images: ["/og-image.png"] }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${serif.variable} ${sans.variable} ${mono.variable}`}>
      <body className="font-sans text-[15px] antialiased">
        <Providers>
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:text-paper"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="content">{children}</main>
          <Footer />
        </Providers>
        <StructuredData />
        {isAnalyticsEnabled ? <Analytics /> : null}
        {isSpeedInsightsEnabled ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}
