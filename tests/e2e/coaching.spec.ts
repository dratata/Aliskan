import { test, expect } from "@playwright/test";

for (const width of [320, 390, 430, 1280]) {
  test("öneriden kısa oturum açılır " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({colorScheme: width === 430 ? "dark" : "light"});
    await page.clock.install({ time: new Date(2026, 11, 12, 21, 15) });
    await page.goto("/");
    await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
    const coach = page.getByRole("region", {name: "Sıradaki küçük adım"});
    await coach.getByRole("button", { name: "2 dk", exact: true }).click();
    await expect(coach.getByText("2 dakika odaklan")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await coach.getByRole("button", {name: "Küçük bir adımla başla"}).click();
    await expect(page.locator(".timer-digits")).toHaveText("02:00");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", {name:"Başlat",exact:true}).click();
    await dialog.getByRole("button", {name:"Duraklat",exact:true}).waitFor();
    await page.clock.fastForward(120100);
    await dialog.getByRole("button", {name:"Tamamladım, kaydet"}).click();
    await dialog.getByText(/Oturum kaydedildi/).waitFor();
    await dialog.getByRole("button",{name:"Kapat",exact:true}).click();
    await coach.getByRole("button",{name:"Planım"}).click();
    await expect(coach.getByText("8 dakika odaklan")).toBeVisible();
    await coach.getByRole("button",{name:"Küçük bir adımla başla"}).click();
    await expect(page.locator(".timer-digits")).toHaveText("08:00");
  });
}
