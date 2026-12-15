import type { Metadata } from "next";
import "@fontsource-variable/eb-garamond";
import "@fontsource-variable/eb-garamond/wght-italic.css";
import "@fontsource-variable/figtree";
import { ToastProvider } from "@/components/ToastProvider";
import "./globals.css";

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
    <html lang="en">
      <body className="min-h-screen bg-cream font-sans text-ink antialiased selection:bg-lavender selection:text-ink">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
