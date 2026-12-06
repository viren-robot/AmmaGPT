import type { Metadata } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const sans = Nunito_Sans({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "sGjCxRUfwO7aV-bZu1R4dFHCwvhFIdK5C3flnZQ_Ocg" },
  title: "AmmaGPT — learning, made just for you",
  description:
    "A patient AI tutor that tailors every lesson, quiz and flashcard to you: your level, your pace, your interests, your language.",
  openGraph: {
    title: "AmmaGPT — learning, made just for you",
    description: "A patient AI tutor that teaches the way a loving mother would.",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">
        {children}
      </body>
    </html>
  );
}
