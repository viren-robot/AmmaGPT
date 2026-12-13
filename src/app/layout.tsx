import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/site";

const sans = Nunito_Sans({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"] });

export const viewport: Viewport = { themeColor: "#fbf6ee", viewportFit: "cover" };

export const metadata: Metadata = {
  appleWebApp: { title: "AmmaGPT", capable: true, statusBarStyle: "default" },
  metadataBase: new URL(SITE_URL),
  verification: { google: "sGjCxRUfwO7aV-bZu1R4dFHCwvhFIdK5C3flnZQ_Ocg" },
  title: "AmmaGPT — a home tutor for your child",
  description:
    "An AI home tutor that follows your child's grade and board (CBSE, ICSE, State, IB), finds weak topics with quick quizzes and builds confidence before exams. 10 days free, then from ₹99 a month, no AutoPay.",
  openGraph: {
    title: "AmmaGPT — a home tutor for your child",
    description: "An AI home tutor that teaches the way a loving mother would.",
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
