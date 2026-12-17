/**
 * E2E smoke tests — verifies the app loads, tabs work, and critical flows function.
 */

import { test, expect } from "@playwright/test";

test.describe("Decision OS — Smoke Tests", () => {
  test.beforeEach(async ({ page }) => {
    // Skip onboarding, force the advanced workspace, and load the visible demo
    // fixture so every test starts from a usable decision state.
    await page.addInitScript(() => {
      localStorage.setItem("decisionos:onboarded", "true");
    });
    await page.goto("/?mode=advanced");
    await page.getByRole("button", { name: "Try Demo Decision" }).click();
    await expect(page.getByRole("heading", { name: "Decision OS" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Builder" })).toBeVisible();
  });

  test("homepage loads with demo decision", async ({ page }) => {
    await expect(page).toHaveTitle(/Decision OS/);
    await expect(page.getByRole("heading", { name: "Decision OS" })).toBeVisible();
    // Demo decision should be selected
    await expect(page.getByRole("combobox", { name: "Select decision" })).toBeVisible();
  });

  test("footer credits Upperslate with a plain nofollow link", async ({ page }) => {
    const credit = page.getByRole("contentinfo").getByRole("link", { name: "Upperslate" });
    await expect(credit).toBeVisible();
    await expect(credit).toHaveAttribute("href", "https://upperslate.com/");
    await expect(credit).toHaveAttribute("rel", "nofollow");
    await expect(credit).not.toHaveAttribute("target", /.+/);
  });

  test("tab navigation works", async ({ page }) => {
    // Builder tab should be active by default
    const builderTab = page.locator('button[role="tab"]:has-text("Builder")');
    await expect(builderTab).toHaveAttribute("aria-selected", "true");

    // Switch to Results
    const resultsTab = page.locator('button[role="tab"]:has-text("Results")');
    await resultsTab.click();
    await expect(resultsTab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#panel-results")).toBeVisible();

    // Switch to Sensitivity
    const sensitivityTab = page.locator('button[role="tab"]:has-text("Sensitivity")');
    await sensitivityTab.click();
    await expect(sensitivityTab).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#panel-sensitivity")).toBeVisible();
  });

  test("Results tab shows rankings with demo data", async ({ page }) => {
    await page.locator('button[role="tab"]:has-text("Results")').click();
    const resultsPanel = page.locator("#panel-results");
    // Should see rankings heading
    await expect(resultsPanel.locator('text="Rankings"')).toBeVisible();
    // Should see at least one rank badge
    await expect(resultsPanel.locator('text="Winner"')).toBeVisible();
  });

  test("keyboard shortcut switches tabs", async ({ page }) => {
    // Press "2" to go to Results
    await page.keyboard.press("2");
    const resultsTab = page.locator('button[role="tab"]:has-text("Results")');
    await expect(resultsTab).toHaveAttribute("aria-selected", "true");

    // Press "3" to go to Sensitivity
    await page.keyboard.press("3");
    const sensitivityTab = page.locator('button[role="tab"]:has-text("Sensitivity")');
    await expect(sensitivityTab).toHaveAttribute("aria-selected", "true");

    // Press "1" to go back to Builder
    await page.keyboard.press("1");
    const builderTab = page.locator('button[role="tab"]:has-text("Builder")');
    await expect(builderTab).toHaveAttribute("aria-selected", "true");
  });

  test("keyboard shortcut opens help dialog", async ({ page }) => {
    await page.keyboard.press("?");
    await expect(page.locator('text="Keyboard Shortcuts"')).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('text="Keyboard Shortcuts"')).not.toBeVisible();
  });

  test("export JSON button downloads file", async ({ page }) => {
    await page.locator('button[role="tab"]:has-text("Results")').click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.locator('button[aria-label="Export results as JSON"]').click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/decision-os-.*\.json$/);
  });

  test("New Decision creates empty decision", async ({ page }) => {
    await page.getByRole("button", { name: "New" }).click();
    // The select should now have an "Untitled Decision" option
    const selector = page.getByRole("combobox", { name: "Select decision" });
    await expect(selector).toContainText("Untitled Decision");
  });

  test("404 page renders for unknown route", async ({ page }) => {
    await page.goto("/nonexistent-route");
    await expect(page.locator("text=Page Not Found")).toBeVisible();
  });

  test("dark mode toggle works", async ({ page }) => {
    const toggle = page.locator('button[aria-label*="Switch to"]');
    await toggle.click();
    // html element should have dark class
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Toggle back
    await toggle.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  // Clipboard permissions only supported in Chromium
  test("share link copies to clipboard", async ({ page, context, browserName }) => {
    test.skip(browserName !== "chromium", "Clipboard permissions only supported in Chromium");
    // Grant clipboard permission
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.locator('button[role="tab"]:has-text("Results")').click();
    await page.locator('button[aria-label="Copy share link"]').click();
    await expect(page.locator('text="Link copied to clipboard!"')).toBeVisible();
  });

  test("Content-Security-Policy header is present", async ({ page }) => {
    const response = await page.goto("/");
    expect(response).not.toBeNull();
    const csp = response!.headers()["content-security-policy"];
    expect(csp).toBeDefined();
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self' 'unsafe-inline'");
    expect(csp).toContain("frame-ancestors 'none'");
  });
});
