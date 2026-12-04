import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";

/**
 * The "site under construction" gate (BacanoWebsiteGate).
 *
 * Bacano turns it on per website; the storefront only mounts it. What can go
 * wrong here is all on the storefront's side: mounting it inside Clerk so the
 * screen loads the auth it was meant to keep out, losing the catalogue from
 * the exported HTML so crawlers see an empty page while the gate checks, or
 * not handing it the build's configuration so phones wait for its live check
 * before painting anything.
 */

const PUBLIC_CONFIG = "GET /api/v1/website/public-config";
const recorded = JSON.parse(
  readFileSync(resolve("tests/fixtures/api.json"), "utf8"),
)[PUBLIC_CONFIG];

/** The recorded configuration with construction switched on, as Bacano sends it. */
async function serveConstruction(page: Page) {
  await page.route("**/api/v1/website/public-config**", (route) =>
    route.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify({
        ...recorded,
        construction: {
          ...recorded.construction,
          enabled: true,
          enforced: true,
        },
      }),
    }),
  );
}

test("with construction off, the store mounts", async ({ page }) => {
  await page.goto("/catalogo/");
  await expect(page.getByText("Producto de ejemplo").first()).toBeVisible();
  await expect(page.getByText("Sitio en construcción")).toHaveCount(0);
});

test("with construction on, the screen replaces the store and asks not to be indexed", async ({
  page,
}) => {
  await serveConstruction(page);
  await page.goto("/catalogo/");

  await expect(page.getByText("Sitio en construcción").first()).toBeVisible();
  await expect(page.getByText("Producto de ejemplo")).toHaveCount(0);
  await expect(
    page.locator('meta[name="robots"][data-bacano-construction="true"]'),
  ).toHaveAttribute("content", "noindex,nofollow");
});

test("the exported HTML is the store itself when the build saw construction off", () => {
  // The root layout hands the gate the configuration the build read, so the
  // store ships painted, not wrapped in a <noscript> until the live check
  // answers. Crawlers see it either way; the live check still runs (above).
  for (const path of ["out/index.html", "out/catalogo/index.html"]) {
    const source = readFileSync(resolve(path), "utf8");
    expect(source, path).not.toContain('data-bacano-static-storefront="true"');
    expect(source, path).toMatch(/Producto de ejemplo/);
  }
});

test("React takes over the painted store without a hydration mismatch", async ({
  page,
}) => {
  const mismatches: string[] = [];
  page.on("console", (message) => {
    // Production React reports a mismatch as minified errors #418, #423, #425.
    if (
      message.type() === "error" &&
      /hydrat|#41[89]|#42[35]/i.test(message.text())
    )
      mismatches.push(message.text());
  });
  for (const path of ["/", "/catalogo/", "/producto/producto-de-ejemplo/"]) {
    await page.goto(path);
    await expect(page.getByText("Producto de ejemplo").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
  }
  expect(mismatches).toEqual([]);
});
