import { metadataBase } from "@/lib/seo";

export default function robots() {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/login",
        "/register",
        "/home",
        "/applications",
        "/bookmarks",
        "/experiences",
        "/feedback",
        "/settings",
        "/profile",
        "/internships",
        "/recruiter/",
        "/api/",
      ],
    },
    sitemap: new URL("/sitemap.xml", metadataBase).toString(),
  };
}
