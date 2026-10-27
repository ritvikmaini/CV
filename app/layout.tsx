import type { Metadata, Viewport } from "next";
import { Archivo, Geist, Geist_Mono, Hanken_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

// ── Type system ───────────────────────────────────────────────────
// Display: heavy editorial grotesque for the name + arc headlines.
// Body:    a calmer grotesque for reading copy in the overlays.
// Mono:    technical accent for metadata (dates, locations, tags, menus)
//          — reinforces the "engineer" identity. Each exposes a CSS var
//          consumed by the Tailwind v4 @theme mapping in globals.css.
const archivo = Archivo({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-archivo",
  display: "swap",
});

const hanken = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-hanken",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jbmono",
  display: "swap",
});

// Geist + Geist Mono: the pages, the page nav, the links row and the pond counter.
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist-face",
  display: "swap",
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono-face",
  display: "swap",
});

// Runs before first paint so the page never flashes the wrong theme: the
// visitor's stored choice, else their OS preference. Mirrors ThemeProvider.
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="dark"}`;

export const metadata: Metadata = {
  title: "Ritvik Maini",
  description:
    "AI Engineer studying AI & ML at TU Darmstadt. Forecasting, machine learning, and data systems.",
  authors: [{ name: "Ritvik Maini" }],
  openGraph: {
    title: "Ritvik Maini — AI Engineer",
    description:
      "AI Engineer studying AI & ML at TU Darmstadt. Forecasting, machine learning, and data systems.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#12110f" },
    { media: "(prefers-color-scheme: light)", color: "#f3f1ec" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${archivo.variable} ${hanken.variable} ${jetbrainsMono.variable} ${geist.variable} ${geistMono.variable}`}
      // data-theme is set by THEME_SCRIPT before React hydrates.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="antialiased">
        {children}
        <script defer src="/analytics.js"></script>
      </body>
    </html>
  );
}
