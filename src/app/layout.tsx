import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Fraunces, Nunito_Sans } from "next/font/google";
import { authEnabled } from "@/lib/auth-config";
import "./globals.css";

const sans = Nunito_Sans({ variable: "--font-sans", subsets: ["latin"] });
const serif = Fraunces({ variable: "--font-serif", subsets: ["latin"] });

export const metadata: Metadata = {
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
        {authEnabled ? (
          <ClerkProvider
            appearance={{
              variables: {
                colorPrimary: "#c4552d",
                colorBackground: "#fffdf8",
                colorForeground: "#2b211b",
                borderRadius: "0.9rem",
                fontFamily: "var(--font-sans)",
              },
            }}
          >
            {children}
          </ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
