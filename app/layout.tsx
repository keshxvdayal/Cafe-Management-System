import type { Metadata, Viewport } from "next";
import { Dancing_Script, Playfair_Display, Poppins } from "next/font/google";
import "./globals.css";

const display = Playfair_Display({ subsets: ["latin"], weight: ["500", "600", "700", "800"], variable: "--font-display" });
const body = Poppins({ subsets: ["latin"], weight: ["300", "400", "500", "600", "700"], variable: "--font-body" });
const script = Dancing_Script({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-script" });

export const metadata: Metadata = {
  title: "Wafflesome HQ — Café Management",
  description: "One place to run every Wafflesome outlet: orders, kitchen, stock, expenses, staff and reports. Built by Brioways.",
  icons: { icon: "/logo-mark.png" },
};

export const viewport: Viewport = { themeColor: "#C43531", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${script.variable}`}>
      <body className="min-h-screen bg-brand-cream font-body text-brand-ink">{children}</body>
    </html>
  );
}
