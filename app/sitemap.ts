import { MetadataRoute } from "next/types";
import { profile } from "@/data/profile";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.SITE_URL || "https://www.amirshetaia.com";
  return [
    { url: base, changeFrequency: "monthly", priority: 1 },
    ...profile.projects.map((p) => ({ url: `${base}/work/${p.slug}`, changeFrequency: "yearly" as const, priority: 0.7 }))
  ];
}
