import type { Metadata, Viewport } from "next";
import { Inter, Newsreader } from "next/font/google";
import "./globals.css";

// next/font downloads at build time and self-hosts the files: no font requests at demo time.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const newsreader = Newsreader({ subsets: ["latin"], variable: "--font-newsreader", display: "swap", weight: ["500", "600"] });

export const metadata: Metadata = {
  title: { default: "medistock", template: "%s | medistock" },
  applicationName: "medistock",
  description: "medistock: healthcare supply intelligence. see what is in stock, where it went and what to do before it runs out or expires. Synthetic demo data.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" className={`${inter.variable} ${newsreader.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
