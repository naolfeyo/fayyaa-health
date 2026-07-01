import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fayyaa Health Support - AI Symptom Triage & Care Navigator",
  description: "An AI-powered multilingual symptom triage assistant and care navigator supporting English, Amharic (አማርኛ), and Afaan Oromo (Oromoo). Supporting voice input and output for accessible healthcare.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
