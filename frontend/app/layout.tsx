import type { Metadata } from "next";
import { SessionProvider } from "@/components/SessionProvider";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "Secure Vault — Your passwords, protected",
  description: "A calmer, safer place for everything you sign in to.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body><ToastProvider><SessionProvider>{children}</SessionProvider></ToastProvider></body>
    </html>
  );
}
