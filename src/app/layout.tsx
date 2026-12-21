import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";

const inter = localFont({
  src: "./fonts/InterVariable.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});
const jetbrainsMono = localFont({
  src: "./fonts/JetBrainsMono-Variable.ttf",
  weight: "100 800",
  variable: "--font-jetbrains-mono",
  display: "swap",
  adjustFontFallback: false,
});

export const metadata = {
  title: "Continuous Beam Analyzer",
  description: "Advanced symbolic and numeric analysis of continuous beams. Calculate shear forces, bending moments, and reactions precisely.",
  keywords: ["civil engineering", "structural analysis", "continuous beam", "bending moment", "shear force diagram", "calculator", "mechanics of materials"],
  authors: [{ name: "Civil Engineer" }],
  openGraph: {
    title: "Continuous Beam Analyzer",
    description: "Advanced symbolic and numeric continuous beam calculator.",
    // Use the deployment URL via env var; no hardcoded fallback that may 404.
    ...(process.env.NEXT_PUBLIC_APP_URL
      ? { url: process.env.NEXT_PUBLIC_APP_URL, siteName: "Continuous Beam Analyzer", type: "website" }
      : {}),
  },
  twitter: {
    card: "summary_large_image",
    title: "Continuous Beam Analyzer",
    description: "Calculate accurate shear force and bending moment diagrams for continuous beams.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{__html: `
          (function() {
            try {
              var t = localStorage.getItem('cba-theme');
              if (!t) t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
              document.documentElement.setAttribute('data-theme', t);
            } catch(e) {}
          })();
        `}} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
