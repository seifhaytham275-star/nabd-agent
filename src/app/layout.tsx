import type { Metadata, Viewport } from "next";
import "./globals.css";
import RegisterSW from "./register-sw";
export const metadata: Metadata = { title: "Nabd Agent", description: "Your private, approval-first AI assistant.", manifest: "/manifest.json", appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Nabd" } };
export const viewport: Viewport = { themeColor: "#080d16", width: "device-width", initialScale: 1, maximumScale: 1 };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><RegisterSW />{children}</body></html>;
}