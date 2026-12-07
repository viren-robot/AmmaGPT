import type { Metadata } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const sans = Nunito_Sans({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: { google: "sGjCxRUfwO7aV-bZu1R4dFHCwvhFIdK5C3flnZQ_Ocg" },
  title: "AmmaGPT — a patient home tutor for your child",
  description:
    "A patient AI home tutor that follows your child's grade and board (CBSE, ICSE, State, IB), finds weak topics with quick quizzes and builds confidence before exams. 1 week free, then ₹99/month.",
  openGraph: {
    title: "AmmaGPT — a patient home tutor for your child",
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
