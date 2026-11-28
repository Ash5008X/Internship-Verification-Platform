import { metadataBase } from "@/lib/seo";

const publicRoutes = [
  "/",
  "/about",
  "/contact",
  "/cookies",
  "/faq",
  "/feedback-policy",
  "/guidelines",
  "/privacy",
  "/recruiter-guide",
  "/report-issue",
  "/report-listing",
  "/student-guide",
  "/support",
  "/terms",
  "/verification",
];

export default function sitemap() {
  const baseUrl = metadataBase.origin;
  const lastModified = new Date();

  return publicRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified,
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : 0.7,
  }));
}