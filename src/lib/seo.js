const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://interncheck-nu.vercel.app";

export const metadataBase = new URL(siteUrl);

export function publicPageMetadata(title, description, path) {
  return {
    title,
    description,
    alternates: {
      canonical: path,
    },
  };
}
