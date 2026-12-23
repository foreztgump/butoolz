import type { MetadataRoute } from "next"
import { SITE_URL } from "../lib/site"

const PAGE_PATHS = [
  "",
  "/gearscore_cal",
  "/baseatkcal",
  "/runes_dreaming",
  "/timers",
  "/shapedoctor",
  "/map",
  "/donate",
]

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGE_PATHS.map((path) => ({ url: `${SITE_URL}${path}` }))
}
