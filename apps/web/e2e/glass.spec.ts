import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { en } from "../src/lib/i18n/messages/en";
import { km } from "../src/lib/i18n/messages/km";
import { Seed } from "./support/seed";
import { expectAccessiblePage, requireApi } from "./support/ui";

const LOCALES = ["en", "km"] as const;
const catalogs = { en, km };

test.beforeEach(async ({ page }) => requireApi(page));

/** "rgba(r, g, b, a)" or "rgb(r, g, b)" as numbers. */
const parse = (css: string) => {
  const [r, g, b, a = 1] = (css.match(/[\d.]+/g) ?? []).map(Number);
  return { r, g, b, a };
};

const style = (page: Page, selector: string, property: string) =>
  page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

for (const locale of LOCALES) {
  test(`TC-116: glass surfaces blur their backdrop, keep their tint floor and leave fields solid white (${locale})`, async ({
    page,
    request,
  }) => {
    await new Seed(request).bookable();
    await page.goto(`/${locale}`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    // The contract: each tint keeps the alpha and colour its contrast figures were worked out for (globals.css).
    const frame = "form[role=search]";
    expect(await style(page, frame, "backdrop-filter")).toContain("blur");
    expect(parse(await style(page, frame, "background-color"))).toMatchObject({ r: 255, g: 255, b: 255 });
    expect(parse(await style(page, frame, "background-color")).a).toBeGreaterThanOrEqual(0.76);
    const panel = "main .glass-dark:has(h1)";
    expect(await style(page, panel, "backdrop-filter")).toContain("blur");
    expect(parse(await style(page, panel, "background-color")).a).toBeGreaterThanOrEqual(0.62);
    const card = "main .glass-frost";
    expect(await style(page, card, "backdrop-filter")).toContain("blur");

    // Forms stay solid: every field in the glass frame is opaque white behind its text.
    const fields = await page.locator(`${frame} label`).evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).backgroundColor),
    );
    expect(fields.length).toBeGreaterThanOrEqual(3);
    for (const colour of fields) expect(colour).toBe("rgb(255, 255, 255)");

    // Open / Closed badges on restaurant cards.
    const badge = page
      .locator("main .glass-dark")
      .filter({ hasText: new RegExp(`${catalogs[locale].search.openNow}|${catalogs[locale].search.closedNow}`) })
      .first();
    await expect(badge).toBeVisible();
    expect(await badge.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");

    await expectAccessiblePage(page);
  });

  test(`TC-116: with reduced transparency every glass surface is a solid colour and the page still passes (${locale})`, async ({
    page,
  }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
    });
    for (const path of [`/${locale}`, `/${locale}/about`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches)).toBe(true);
      const surfaces = await page.locator("main .glass, main .glass-dark, main .glass-frost").evaluateAll((els) =>
        els.map((el) => {
          const cs = getComputedStyle(el);
          return { filter: cs.backdropFilter, background: cs.backgroundColor };
        }),
      );
      expect(surfaces.length).toBeGreaterThan(0);
      for (const s of surfaces) {
        expect(s.filter).toBe("none");
        expect(parse(s.background).a).toBe(1);
      }
      await expectAccessiblePage(page);
    }
  });

  test(`TC-116: text on glass holds 4.5:1 over the worst backdrop, pure white (${locale})`, async ({ page, request }) => {
    await new Seed(request).bookable();
    for (const path of [`/${locale}`, `/${locale}/about`]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Axe cannot measure text over a photo, so put plain white behind every glass surface and let it do the sums.
      await page.evaluate(() => {
        document.querySelectorAll<HTMLElement>("img, main [aria-hidden='true']").forEach((el) => {
          if (!el.closest("svg") && !el.matches(".glass, .glass-dark, .glass-frost")) el.style.visibility = "hidden";
        });
        document.querySelectorAll<HTMLElement>("main .glass, main .glass-dark").forEach((glass) => {
          for (let el = glass.parentElement; el && el !== document.body; el = el.parentElement) {
            el.style.setProperty("background", "#fff", "important");
          }
        });
      });
      const { violations } = await new AxeBuilder({ page })
        .withRules(["color-contrast"])
        .include("main .glass, main .glass-dark")
        // The orange word of the home headline needs the hero's dark photo scrim, which is hidden here. It is checked
        // by the normal page scan above.
        .exclude("h1 span.text-orange-400")
        .analyze();
      expect(
        violations.map((v) => `${v.id}: [${v.nodes.map((n) => n.target.join(" ")).join(", ")}]`),
        path,
      ).toEqual([]);
    }
  });
}
