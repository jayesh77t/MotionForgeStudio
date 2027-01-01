import type { Metadata, Viewport } from "next";
import { Geist, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { SiteLoader } from "@/components/site/SiteLoader";
import { SmoothScroll } from "@/components/site/SmoothScroll";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jetbrains", display: "swap" });
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });

export const metadata: Metadata = {
  title: "MotionForge Studio — Turn your designs into motion",
  description:
    "Create stunning 3D animations, product showcases, and looping videos directly in your browser. 82 motion templates, card padding and real MP4 / WebM export.",
  applicationName: "MotionForge Studio",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#010101",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable} ${geist.variable}`}>
      <body className="min-h-screen bg-base font-sans text-ink antialiased">
        <SiteLoader />
        <SmoothScroll />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
