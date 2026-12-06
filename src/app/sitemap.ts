import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE_URL, lastModified: new Date(), changeFrequency: "weekly", priority: 1 },
    ...["terms", "privacy", "refunds", "contact"].map((p) => ({ url: `${SITE_URL}/${p}`, lastModified: new Date(), changeFrequency: "yearly" as const, priority: 0.3 })),
    { url: `${SITE_URL}/sign-in`, lastModified: new Date(), changeFrequency: "monthly", priority: 0.5 },
  ];
}
