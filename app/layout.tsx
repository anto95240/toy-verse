import { Analytics } from "@vercel/analytics/react";
import type { Metadata } from "next";
import type { Viewport } from "next";
import { Lato as GoogleLato, Montserrat_Alternates } from "next/font/google";
import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
import BottomNav from "@/components/layout/BottomNav";
import { ToastProvider } from "@/context/ToastContext";
import { FabProvider } from "@/context/FabContext";
import { ScannerProvider } from "@/context/ScannerContext";

config.autoAddCss = false;

import "./globals.css";

const Lato = GoogleLato({
  subsets: ["latin"],
  variable: "--font-text",
  weight: ["400", "700"],
  display: "swap",
});

const MontserratAlternates = Montserrat_Alternates({
  subsets: ["latin"],
  variable: "--font-title",
  weight: ["600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Jouetopia",
  description: "Organisez et gérez votre collection de jouets avec Jouetopia",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon-192x192.png",
    apple: "/icons/icon-512x512.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#4A90E2",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr" data-theme="dark" data-scroll-behavior="smooth" className={`${Lato.variable} ${MontserratAlternates.variable}`} suppressHydrationWarning>
      <body 
        className={`${Lato.className} ${MontserratAlternates.className}`}
        suppressHydrationWarning={true}
      >
        <Analytics />
        <ToastProvider>
          <FabProvider>
            <ScannerProvider>
              <div className="pb-20 xl:pb-0 min-h-screen">
                {children}
              </div>

              <BottomNav />
            </ScannerProvider>
          </FabProvider>
        </ToastProvider>
      </body>
    </html>
  );
}