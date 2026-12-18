import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  await expect(page.getByRole("heading", { name: "Bugün, kendin için." })).toBeVisible();
}
async function nav(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Ana navigasyon" }).getByRole("button", { name, exact: true }).click();
}
test("sade başlangıç üç alışkanlık seçer, ilgisiz hızlı kayıt göstermez", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".onboard-habits button[aria-pressed=true]")).toHaveCount(3);
  await page.getByRole("button", { name: "Tüm alanları seç", exact: true }).click();
  await expect(page.locator(".onboard-habits button[aria-pressed=true]")).toHaveCount(8);
  await page.getByRole("button", { name: "Sade başlangıç", exact: true }).click();
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  await expect(page.locator(".task-row")).toHaveCount(3);
  await expect(page.getByRole("button", { name: /Sigara kaydı/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Su ekle/ })).toBeVisible();
});
test("tek adım görünümü kalıcıdır, sıradaki göreve geçer ve tüm planı korur", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 9, 18, 21, 10) });
  await setup(page);
  await page.getByRole("button", { name: "Tek adım", exact: true }).click();
  await expect(page.locator(".task-row")).toHaveCount(1);
  await expect(page.locator(".task-row")).toContainText("Küçük bir çalışma");
  await expect(page.locator(".hero")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Tek adım", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Küçük bir çalışma seçenekleri" }).click();
  await page.getByRole("button", { name: "Tamamladım", exact: true }).click();
  await expect(page.locator(".task-row")).toHaveCount(1);
  await expect(page.locator(".task-row")).not.toContainText("Küçük bir çalışma");
  await page.getByRole("button", { name: "Tüm adımlar", exact: true }).click();
  await expect(page.locator(".task-row")).toHaveCount(3);
  await expect(page.locator(".task-row.done")).toContainText("Küçük bir çalışma");
});
test("kısa çalışma bugünkü kalan miktarı gösterir ve yenilemede korunur", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Sesli veya metinle kayıt", exact: true }).click();
  await page.getByLabel("Konuşma / metin").fill("Bugün 2 dakika ders çalıştım.");
  await page.getByRole("button", { name: "Kaydı önizle", exact: true }).click();
  await page.getByRole("button", { name: "Onayla ve kaydet", exact: true }).click();
  await page.getByText("Onayladığın kayıt eklendi.", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  const progress = page.getByRole("progressbar", { name: "Küçük bir çalışma kayıt ilerlemesi" });
  await expect(progress).toHaveAttribute("aria-valuenow", "20");
  await expect(page.getByText("Kayıt: 2 / 10 dk · 8 dk kaldı", { exact: true })).toBeVisible();
  await page.reload();
  await expect(progress).toHaveAttribute("aria-valuenow", "20");
});
test("elle tamamlama kayıt uydurmaz, su geri alma ilerlemeyi geri çeker", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Küçük bir çalışma seçenekleri" }).click();
  await page.getByRole("button", { name: "Tamamladım", exact: true }).click();
  await page.getByRole("button", { name: "Tüm adımlar", exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "Küçük bir çalışma kayıt ilerlemesi" })).toHaveAttribute("aria-valuenow", "0");
  await expect(page.getByText("Plan işaretlendi; ayrıntılı kayıt hedeften ayrı tutulur.")).toBeVisible();
  await page.getByRole("button", { name: /Su ekle/ }).click();
  await expect(page.getByRole("progressbar", { name: "Bir bardak su kayıt ilerlemesi" })).toHaveAttribute("aria-valuenow", "100");
  await page.getByRole("button", { name: "Geri al", exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "Bir bardak su kayıt ilerlemesi" })).toHaveAttribute("aria-valuenow", "0");
});
test("boş plandan alışkanlık seçimine tek dokunuşla ulaşılır", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Seçimi temizle", exact: true }).click();
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  await expect(page.getByText("Bugün planında adım yok.", { exact: false })).toBeVisible();
  await expect(page.locator(".progress-ring")).toHaveText("—");
  await page.getByRole("button", { name: "Alışkanlık seç", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Alışkanlıkların", exact: true })).toBeVisible();
  await page.getByRole("switch", { name: "Küçük bir çalışma etkinleştir" }).click();
  await nav(page, "Bugün");
  await expect(page.locator(".task-row")).toHaveCount(1);
});
test("tekrar günlerini boş bırakmak açıklanır ve kaydedilmez", async ({ page }) => {
  await setup(page);
  await nav(page, "Alışkanlıklar");
  await page.locator(".card").filter({ has: page.getByRole("heading", { name: "Küçük bir çalışma", exact: true }) })
    .getByRole("button", { name: "Hedef ve saatleri düzenle" }).click();
  for (const day of ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"])
    await page.getByRole("button", { name: day, exact: true }).click();
  await expect(page.getByText("Planında görünmesi için en az bir tekrar günü seç.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Değişiklikleri kaydet" })).toBeDisabled();
  await page.getByRole("button", { name: "Pzt", exact: true }).click();
  await page.getByRole("button", { name: "Değişiklikleri kaydet" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".card").filter({ has: page.getByRole("heading", { name: "Küçük bir çalışma", exact: true }) }).locator(".habit-bottom")).toContainText("Pzt");
});
test("dar mobil ve masaüstünde plan taşmaz, gezinme seçimi anlaşılır", async ({ page }) => {
  await setup(page);
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const mode of ["Tek adım", "Kalan adımlar", "Tüm adımlar"]) {
      await page.getByRole("button", { name: mode, exact: true }).click();
      await expect(page.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Tek adım", exact: true }).click();
  await expect(page.getByRole("navigation").getByRole("button", { name: "Bugün", exact: true })).toHaveAttribute("aria-current", "page");
  await page.screenshot({ path: "test-results/usability-focus-mobile.png", fullPage: true });
});
