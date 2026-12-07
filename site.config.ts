/**
 * Site-wide settings. Change these before you deploy.
 */
export const site = {
  name: "Pebble",
  /** Your live address, used for the sitemap and social previews. */
  url: process.env.NEXT_PUBLIC_SITE_URL || "https://pebble.netlify.app",
  description:
    "Hand-picked tools for everyday files: compress images, merge and split PDFs, format JSON and more. Free, no sign-up, and nothing ever gets uploaded.",
  /**
   * Where "Want to sponsor Pebble? Get in touch" points.
   * Leave empty to hide the line. Example: "mailto:you@example.com" or "https://x.com/you".
   */
  sponsorUrl: process.env.NEXT_PUBLIC_SPONSOR_URL || "",
};
