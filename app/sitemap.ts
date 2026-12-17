import { MetadataRoute } from "next/types";
import { caseStudies } from "@/lib/work";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.SITE_URL?.trim() || "https://www.amirshetaia.com";
  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1
    },
    ...caseStudies.map((c) => ({
      url: `${baseUrl}/work/${c.slug}`,
      lastModified: new Date(),
      changeFrequency: "yearly" as const,
      priority: 0.7
    }))
  ];
}
