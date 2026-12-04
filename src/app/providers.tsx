"use client";

import type { ResolvedWebsitePublicConfig } from "@bacano/sdk";
import { BacanoWebsiteGate } from "@bacano/sdk/react";
import { I18nProvider } from "@heroui/react";
import type { ReactNode } from "react";
import { storeConfig } from "@/config/store";
import { BuyerAccountsProvider } from "@/features/account/BuyerAccountsProvider";
// <commerce>
import { CommerceProviders } from "@/features/commerce/CommerceProviders";
// </commerce>
import { getBacanoEnv } from "@/lib/bacano/env";

/**
 * Bacano's "site under construction" screen, switched on per website in the
 * platform, never in this repository.
 *
 * Outside everything else on purpose: while the screen is active nothing below
 * it mounts, so Clerk and the SDK never initialise and no measurement fires.
 *
 * `initialConfig` is the configuration the build read
 * (`getInitialWebsiteConfig`, in the root layout). When it says construction
 * is off, the store is painted straight from the exported HTML and the gate
 * confirms live behind it, switching to the construction screen if that
 * changed since the last publish: after switching construction on or off in
 * Bacano, publish again. Without it (a build that could not reach Bacano) the
 * exported HTML keeps the store inside a `<noscript>` until the live check
 * answers, so crawlers and visitors without JavaScript still see it. A failure
 * to read the configuration opens the site rather than taking it down. See
 * STOREFRONT_CONSTRUCTION.md in @bacano/sdk.
 */
export function Providers({
  children,
  initialConfig,
}: {
  children: ReactNode;
  initialConfig?: ResolvedWebsitePublicConfig | null;
}) {
  return (
    <BacanoWebsiteGate config={getBacanoEnv()} initialConfig={initialConfig}>
      <StorefrontProviders>{children}</StorefrontProviders>
    </BacanoWebsiteGate>
  );
}

/**
 * The store, below the gate.
 *
 * `BuyerAccountsProvider` mounts the SDK, measurement and — only when Bacano's
 * public configuration carries a Clerk key and the route needs it — Clerk.
 * Buyer accounts are opt-in per website, so most stores have no key and run
 * guest-only; nothing here waits on a Clerk that will never load.
 *
 * Store-only pieces are marked `<commerce>`: `pnpm setup:site --tipo=sitio`
 * removes them for an informational site (see scripts/setup-site.mjs).
 */
function StorefrontProviders({ children }: { children: ReactNode }) {
  return (
    <I18nProvider locale={storeConfig.locale}>
      <BuyerAccountsProvider>
        {/* <commerce> */}
        <CommerceProviders>
          {/* </commerce> */}
          {children}
          {/* <commerce> */}
        </CommerceProviders>
        {/* </commerce> */}
      </BuyerAccountsProvider>
    </I18nProvider>
  );
}
