import { MetadataRoute } from "next/types";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.SITE_URL?.trim() || "https://www.amirshetaia.com";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: "/lab"
      }
    ],
    sitemap: `${baseUrl}/sitemap.xml`
  };
}
