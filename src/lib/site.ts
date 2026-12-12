/** The public address of the website, used in the sitemap and robots.txt. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://ammagpt.com").replace(/\/$/, "");

/** Who runs AmmaGPT and how to reach them; shown on the Contact and policy pages. Set these in Vercel. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "customercare@ammagpt.com";
/** Where learners and parents send ideas, suggestions and feedback. */
export const FEEDBACK_EMAIL = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL || "ammagpttips@ammagpt.com";
export const OPERATOR_NAME = process.env.NEXT_PUBLIC_OPERATOR_NAME || "AmmaGPT";
export const CONTACT_ADDRESS = process.env.NEXT_PUBLIC_CONTACT_ADDRESS || "";

export const LEGAL_LINKS = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/refunds", label: "Refunds & cancellation" },
  { href: "/contact", label: "Contact" },
];
