import "./globals.css";
import "./hero-name.css";
import localFont from "next/font/local";
import { Hubot_Sans, Inter, JetBrains_Mono, Mona_Sans } from "next/font/google";
import type { Metadata, Viewport } from "next/types";
import { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { isAnalyticsEnabled, isSpeedInsightsEnabled } from "@/lib/analytics";
import { Providers } from "./providers";
import { StructuredData } from "./components/structured-data";
import { ArcadeMode } from "./components/arcade-mode";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  preload: false,
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  preload: false,
  display: "swap",
});

const spaceGrotesk = localFont({
  src: "./fonts/space-grotesk.woff2",
  variable: "--font-space-grotesk",
  preload: false,
  weight: "300 700",
  display: "swap",
});

// The hero name has its own small preload. Load the full families on demand.
const hubotSans = Hubot_Sans({
  subsets: ["latin"],
  variable: "--font-hubot",
  axes: ["wdth"],
  display: "swap",
  preload: false,
});

const monaSans = Mona_Sans({
  subsets: ["latin"],
  variable: "--font-mona",
  display: "swap",
  preload: false,
});

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0b0809" },
    { media: "(prefers-color-scheme: light)", color: "#f4f6f8" },
  ],
};

const siteUrl = process.env.SITE_URL?.trim() || "https://www.amirshetaia.com";

// A shared preview must fetch the artwork from that build, even before launch.
const shareBase = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : siteUrl;
const card = {
  url: new URL("/og-image.png?v=aperture", shareBase).href,
  width: 1200,
  height: 630,
  alt: "Amir Shetaia, Senior Software Engineer at AMD. GPU drivers for ROCm.",
  type: "image/png",
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Amir Shetaia | Senior Software Engineer @ AMD",
  description:
    "Senior Software Engineer at AMD developing GPU drivers for the ROCm platform. Specializing in HPC, ML systems, and formal verification.",
  applicationName: "Amir Shetaia",
  authors: [{ name: "Amir Shetaia", url: siteUrl }],
  creator: "Amir Shetaia",
  publisher: "Amir Shetaia",
  alternates: { canonical: siteUrl },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
  },
  // Icons are provided by the app/ file conventions: icon.svg (modern),
  // favicon.ico (legacy), apple-icon.png (iOS). No manual overrides needed.
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    siteName: "Amir Shetaia",
    title: "Amir Shetaia | Senior Software Engineer @ AMD",
    description: "GPU drivers for ML & data center workloads on ROCm. HPC optimization, formal methods, and verification systems.",
    images: [card],
  },
  twitter: {
    card: "summary_large_image",
    title: "Amir Shetaia | Senior Software Engineer @ AMD",
    description: "GPU drivers for ML & data center workloads on ROCm. HPC, formal methods, verification.",
    images: [card],
  }
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      data-darkreader-skip
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} ${hubotSans.variable} ${monaSans.variable}`}
    >
      <head>
        <link rel="preload" as="font" type="font/woff2" href="/fonts/aperture-name.woff2" crossOrigin="anonymous" />
        <link rel="preload" as="font" type="font/woff2" href="/fonts/ApertureText.woff2" media="(max-width: 767px)" crossOrigin="anonymous" />
      </head>
      <body className="font-sans antialiased text-[15px] sm:text-base" suppressHydrationWarning data-darkreader-skip>
        <Providers>{children}</Providers>
        <noscript><style>{`[data-reveal] { opacity: 1 !important; transform: none !important; filter: none !important; }`}</style></noscript>
        <div className="grain" aria-hidden />
        <div className="crt" aria-hidden />
        <ArcadeMode />
        <StructuredData />
        {isAnalyticsEnabled ? <Analytics /> : null}
        {isSpeedInsightsEnabled ? <SpeedInsights /> : null}
      </body>
    </html>
  );
}
