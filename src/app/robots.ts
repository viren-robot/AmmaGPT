import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // The app itself and the API are private to signed-in learners.
    rules: { userAgent: "*", allow: "/", disallow: ["/learn", "/api/", "/admin"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
