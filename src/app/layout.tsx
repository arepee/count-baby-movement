import type { Metadata, Viewport } from "next";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import TabBar from "@/components/TabBar";
import { ConfirmProvider } from "@/components/ui/ConfirmationDialog";
import "./globals.css";

export const metadata: Metadata = {
  title: "Baby Movement",
  description: "Hourly fetal movement log",
  applicationName: "Baby Movement",
  appleWebApp: {
    capable: true,
    title: "Kicks",
    statusBarStyle: "default",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: [
    // The two `bg` token values (warm oat / plum-black).
    { media: "(prefers-color-scheme: light)", color: "#fbf6f0" },
    { media: "(prefers-color-scheme: dark)", color: "#17121a" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <ConfirmProvider>
          <main className="app">{children}</main>
          <TabBar />
        </ConfirmProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
