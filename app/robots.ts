import type { MetadataRoute } from "next";

/** The staging copy may be visited too: that is how search engines learn to leave it out (see next.config.ts). */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/auth/", "/health"] },
    sitemap: process.env.STAGING ? undefined : process.env.SITE_URL + "/sitemap.xml",
  };
}
