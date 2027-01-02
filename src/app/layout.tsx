import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { ThemeScript } from "@/components/ThemeScript";
import { SeasonalFX } from "@/components/SeasonalFX";
import { GoldenDog } from "@/components/GoldenDog";
import { SakuraScene } from "@/components/SakuraScene";
import { ForestScene } from "@/components/ForestScene";
import { WinterScene } from "@/components/WinterScene";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

const beVietnam = Be_Vietnam_Pro({
  variable: "--font-be-vietnam",
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Quản Lý Chi Tiêu",
  description: "Quản lý chi tiêu cá nhân và nhóm — nhanh, đẹp, riêng tư.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "Chi Tiêu" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f1a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi" className={`${beVietnam.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeScript />
        <ServiceWorkerRegister />
        <div className="glass-orbs" aria-hidden="true" />
        <SakuraScene />
        <ForestScene />
        <WinterScene />
        {children}
        <SeasonalFX />
        <GoldenDog />
      </body>
    </html>
  );
}
