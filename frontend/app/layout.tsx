import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["300", "400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "SkyPulse — Flight Delay Intelligence",
  description:
    "AI-powered flight delay prediction with SHAP explainability, real-time aviation analytics, and smart travel insights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-[#0a0e1a] text-[#f0f4ff] antialiased">
        {children}
      </body>
    </html>
  );
}
