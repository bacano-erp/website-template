import {
  getWebsitePublicConfig,
  type ResolvedWebsitePublicConfig,
} from "@bacano/sdk";
import { requireSiteUrl } from "@/lib/site-url";
import { getBacanoEnv } from "./env";

/**
 * The website's public configuration as the build sees it, for
 * BacanoWebsiteGate. With construction off the gate paints the store at once
 * instead of waiting for its live check, which held the first paint back by
 * about two seconds on a phone; the live check still runs and wins.
 *
 * `force-cache`: a static export refuses `no-store`, and every page of a build
 * shares one answer. The timeout keeps a slow API from holding up a publish;
 * without an answer the gate waits for the live check, as before. See
 * "Pintar de una vez con la configuración del build" in @bacano/sdk's
 * STOREFRONT_CONSTRUCTION.md.
 */
export function getInitialWebsiteConfig(): Promise<ResolvedWebsitePublicConfig | null> {
  const { apiUrl, websiteSlug } = getBacanoEnv();
  return getWebsitePublicConfig({
    apiUrl,
    websiteSlug,
    origin: new URL(requireSiteUrl()).origin,
    cache: "force-cache",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
}
