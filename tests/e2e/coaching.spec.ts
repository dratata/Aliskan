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

test("kısmi egzersizden sonra kalan süre rehbere taşınır", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 11, 12, 12, 30) });
  await page.goto("/");
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  const coach = page.getByRole("region", {name: "Sıradaki küçük adım"});
  const start = coach.getByRole("button", {name: "Küçük bir adımla başla"});
  await start.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", {name: /Burada bitir ve/}).click();
  await dialog.getByLabel("Gerçekte yaptığın süre (dk)").fill("4");
  await dialog.getByRole("button", {name: "Egzersizi kaydet"}).click();
  await dialog.getByText("Vücuduna zaman ayırdın.").waitFor();
  await dialog.getByRole("button", {name:"Kapat",exact:true}).click();
  await coach.getByRole("button", { name: "2 dk", exact: true }).click();
  await expect(coach).toContainText("1 dakika rahat");
  await start.click();
  await expect(dialog.locator(".timer-digits")).toHaveText("01:00");
});

test("nefes puanları boşsa otomatik değer yazılmaz", async ({page}) => {
  await page.clock.install({ time: new Date(2026, 11, 12, 7, 0) });
  await page.goto("/");
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  await page.getByRole("button", { name: "Küçük bir adımla başla", exact:true }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("combobox", {name:"Nefes süresi",exact:true})).toHaveValue("1");
  await dialog.getByRole("button", {name:"Başlat", exact:true}).click();
  await dialog.getByRole("button", {name:"Duraklat", exact:true}).waitFor();
  await page.clock.fastForward(60100);
  await dialog.getByRole("button", {name:"Tamamladım, kaydet"}).click();
  await dialog.getByText(/Oturum kaydedildi/).waitFor();
  const data = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>(resolve => {
      const request = indexedDB.open("aliskan-local");
      request.onsuccess = () => resolve(request.result);
    });
    const state = await new Promise<any>(resolve => {
      const request = db.transaction("app").objectStore("app").get("state");
      request.onsuccess = () => resolve(request.result);
    });
    db.close();
    return state.events.find((e: any) => e.type === "breathing").data;
  });
  expect(data).not.toHaveProperty("stressBefore");
  expect(data).not.toHaveProperty("stressAfter");
});

test("öğün enerjisi kcal olarak saklanır ve düzenlenir", async ({page}) => {
  await page.goto("/");
  await page.getByRole("button", {name:"Tüm alanları seç",exact:true}).click();
  await page.getByRole("button", {name:/Küçük bir adımla başlayalım/}).click();
  await page.locator(".task-row").getByRole("heading", { name: "Akşam farkındalığı" }).click();
  await page.getByLabel("Ne yedin?").fill("Çorba, yoğurt ve sebze");
  await page.getByText("İsteğe bağlı tahmini protein / enerji").click();
  await page.getByLabel("Tahmini enerji (kcal)").fill("500");
  await page.getByRole("button", {name: "Öğünü kaydet"}).click();
  await expect(page.getByText(/500 kcal/)).toBeVisible();
  await page.reload();
  await page.getByRole("navigation", {name:"Ana navigasyon"}).getByRole("button", {name:"Profil"}).click();
  await page.getByRole("button", {name:"Kayıtlarımı aç"}).click();
  await page.getByRole("button", {name:"Öğün kaydını düzenle"}).click();
  await page.getByLabel("Tahmini enerji (kcal)").fill("475");
  await page.getByRole("button", {name:"Kaydı güncelle"}).click();
  await expect(page.getByText(/475 kcal/)).toBeVisible();
});

test("dar mobilde sayaçsız çalışma bugün ve geçmişe kaydedilir", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.clock.install({ time: new Date(2026, 11, 12, 21, 15) });
  await page.goto("/");
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  const nav = page.getByRole("navigation", { name: "Ana navigasyon" });
  await nav.getByRole("button", { name: "Başlat", exact: true }).click();
  await page.locator(".start-card").filter({ hasText: "Odaklan" }).click();
  const dialog = page.getByRole("dialog");
  const open = () => dialog.getByRole("button", { name: "Sayaçsız çalışma kaydı" }).click();
  await open();
  await expect(dialog.getByRole("button", { name: "Çalışma süresini kaydet" })).toBeDisabled();
  await dialog.getByRole("group", { name: "Hazır süreler" }).getByRole("button", { name: "10 dk" }).click();
  await dialog.getByLabel("Kaydın konusu (isteğe bağlı)").fill("Ders notu");
  await dialog.getByRole("button", { name: "Çalışma süresini kaydet" }).click();
  await expect(dialog.locator(".study-total")).toContainText("10 / 10 dk");
  await expect(dialog.getByText("Ders notu", { exact: true })).toBeVisible();
  await open();
  await dialog.getByLabel("Çalışma tarihi").fill("2026-12-11");
  await dialog.getByLabel("Net çalışma süresi (dk)").fill("7");
  await dialog.getByRole("button", { name: "Çalışma süresini kaydet" }).click();
  await expect(dialog.locator(".study-total")).toContainText("10 / 10 dk");
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await dialog.getByRole("button", { name: "Kapat", exact: true }).click();
  await nav.getByRole("button", { name: "Profil", exact: true }).click();
  await page.getByRole("button", { name: "Kayıtlarımı aç" }).click();
  await expect(page.getByText("Çalışma · 7 dk")).toBeVisible();
});
