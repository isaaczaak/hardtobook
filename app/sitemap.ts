import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: "https://www.hardtobook.xyz",
      changeFrequency: "daily",
      priority: 1,
    },
  ];
}
