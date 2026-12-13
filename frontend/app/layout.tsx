import type { Metadata } from "next";
import { EB_Garamond, Figtree } from "next/font/google";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-eb-garamond",
});

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-figtree",
});

export const metadata: Metadata = {
  title: "CramMate — Voice in Motion for Lectures",
  description:
    "Convert multilingual lecture recordings and live speech into timestamped transcripts, structured study notes, flashcards, and semantic search.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${ebGaramond.variable} ${figtree.variable}`}>
      <body className="min-h-screen bg-cream font-sans text-ink antialiased selection:bg-lavender selection:text-ink">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
