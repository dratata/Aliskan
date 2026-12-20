import { expect, test, type Page } from "@playwright/test";

async function setup(page: Page, time = new Date(2026, 9, 28, 12, 5)) {
  await page.clock.install({ time });
  await page.goto("/");
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
}
async function nav(page: Page, name: string) {
  const region = (page.viewportSize()?.width ?? 390) > 760 ? page.locator(".desktop-nav") : page.getByRole("navigation", { name: "Ana navigasyon" });
  await region.getByRole("button", { name, exact: true }).click();
}
async function addHabit(page: Page, weekly = true, remind = false) {
  await nav(page, "Alışkanlıklar");
  await page.getByRole("button", { name: "Kendi alışkanlığını ekle", exact: true }).click();
  await page.getByRole("button", { name: "Kitap oku", exact: true }).click();
  await page.getByLabel("Başlangıç tarihi", { exact: true }).fill("2026-10-26");
  await page.getByLabel("Plan saati", { exact: true }).fill("12:10");
  if (weekly) await page.getByRole("combobox", { name: "Takip sıklığı", exact: true }).selectOption("weekly");
  if (remind) await page.getByLabel("Uygulama açıkken hatırlat", { exact: true }).check();
  await saveHabit(page);
  await nav(page, "Bugün");
}
async function saveHabit(page: Page) {
  await page.getByRole("button", { name: "Kişisel alışkanlığı kaydet", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function recordDay(page: Page, date: string, value: string) {
  await page.getByRole("button", { name: "Bugünün kaydını aç", exact: true }).click();
  await page.getByLabel("Kişisel kayıt tarihi", { exact: true }).fill(date);
  await page.getByRole("spinbutton", { name: "Günlük toplam (sayfa)", exact: true }).fill(value);
  await saveAmount(page);
}
async function saveAmount(page: Page) {
  await page.getByRole("button", { name: "Günlük miktarı kaydet", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function pause(page: Page, start: string, end: string) {
  await page.getByRole("button", { name: "Planlı mola ekle", exact: true }).click();
  await page.getByLabel("Mola başlangıcı", { exact: true }).fill(start);
  await page.getByLabel("Mola bitişi (dahil)", { exact: true }).fill(end);
  await page.getByRole("button", { name: "Molayı kaydet", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function week(page: Page) {
  await nav(page, "Gelişim");
  await page.getByRole("button", { name: "Haftalık görünüm", exact: true }).click();
}

test("haftada üç gün hedefi gerçek günleri sayar, kalan günleri otomatik tamamlamaz", async ({ page }) => {
  await setup(page); await addHabit(page);
  await recordDay(page, "2026-10-26", "15");
  await expect(page.locator(".weekly-personal-goal")).toContainText("1 / 3 gün tamamlandı");
  await recordDay(page, "2026-10-27", "5");
  await recordDay(page, "2026-10-28", "5");
  await expect(page.locator(".weekly-personal-goal")).toContainText("Haftalık hedef tamam");
  await page.clock.fastForward(86400000);
  await expect(page.locator(".personal-task")).toHaveCount(0);
  await expect(page.locator(".weekly-personal-goal")).toContainText("3 / 3 gün tamamlandı");
  await week(page);
  const row = page.getByRole("region", { name: "Kitap oku haftası", exact: true });
  await expect(row.locator(".week-cell.done")).toHaveCount(3);
  await expect(row.getByRole("button", { name: /29 Ekim Perşembe · Kayıt yok/ })).toBeVisible();
});

test("günlükten haftalığa geçiş ve hedef düzenleme bu haftanın hedefini bozmaz", async ({ page }) => {
  await setup(page); await addHabit(page, false);
  await page.getByRole("button", { name: "+1 sayfa kaydet", exact: true }).click();
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
  await nav(page, "Alışkanlıklar");
  await page.locator(".personal-habit").getByRole("button", { name: "Düzenle", exact: true }).click();
  await page.getByRole("combobox", { name: "Takip sıklığı", exact: true }).selectOption("weekly");
  await saveHabit(page); await nav(page, "Bugün");
  await page.getByRole("button", { name: "+1 sayfa kaydet", exact: true }).click();
  await expect(page.locator(".personal-task")).toContainText("2 / 5 sayfa");
  await nav(page, "Alışkanlıklar");
  await page.locator(".personal-habit").getByRole("button", { name: "Düzenle", exact: true }).click();
  await page.getByRole("combobox", { name: "Haftada kaç gün?", exact: true }).selectOption("5");
  await saveHabit(page); await nav(page, "Bugün");
  await expect(page.locator(".weekly-personal-goal")).toContainText("0 / 3 gün tamamlandı");
  await page.clock.setSystemTime(new Date(2026, 10, 2, 12, 5)); await page.reload();
  await expect(page.locator(".weekly-personal-goal")).toContainText("0 / 5 gün tamamlandı");
});

test("planlı mola bekleyen adımları dinlendirir ve tamamlanmış geçmişi korur", async ({ page }) => {
  await setup(page); await addHabit(page);
  await page.getByRole("button", { name: "Küçük bir çalışma seçenekleri", exact: true }).click();
  await page.getByRole("button", { name: "Tamamladım", exact: true }).click();
  await pause(page, "2026-10-28", "2026-10-30");
  await expect(page.getByText("Planın bugün molada", { exact: true })).toBeVisible();
  await expect(page.locator(".task-row.pending")).toHaveCount(0);
  await expect(page.locator(".progress-ring")).toHaveCount(0);
  await page.getByRole("button", { name: "Tüm adımlar", exact: true }).click();
  await expect(page.locator(".task-row.done")).toContainText("Küçük bir çalışma");
  await page.getByRole("button", { name: "Bugün devam et", exact: true }).click();
  await expect(page.locator(".task-row")).toHaveCount(4);
  await expect(page.locator(".task-row.done")).toContainText("Küçük bir çalışma");
});

test("gelecek mola gece yarısında başlar, bitişten sonraki gün plan geri gelir", async ({ page }) => {
  await setup(page, new Date(2026, 9, 28, 23, 55));
  await pause(page, "2026-10-29", "2026-10-30");
  await expect(page.locator(".task-row")).toHaveCount(3);
  await expect(page.getByText("Bir molan planlandı", { exact: true })).toBeVisible();
  await page.clock.fastForward(600000);
  await expect(page.getByText("Planın bugün molada", { exact: true })).toBeVisible();
  await expect(page.locator(".task-row")).toHaveCount(0);
  await page.clock.fastForward(172800000);
  await expect(page.locator(".task-row")).toHaveCount(3);
  await expect(page.getByText("Planın bugün molada", { exact: true })).toHaveCount(0);
});

test("mola eski alışkanlık hatırlatmasını kapatır, bağımsız zamanlayıcı bitişini korur", async ({ page }) => {
  await setup(page); await addHabit(page, true, true);
  await expect(page.locator(".reminder-toast")).toContainText("Kitap oku");
  await page.getByRole("heading", { name: "Küçük bir çalışma", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Başlat", exact: true }).click();
  await page.getByRole("button", { name: "Kapat", exact: true }).click();
  await pause(page, "2026-10-28", "2026-10-29");
  await expect(page.locator(".reminder-toast")).toHaveCount(0);
  await page.clock.fastForward(600100);
  await expect(page.getByText("Oturumun tamamlandı. Kaydını tamamlamak için rehberi aç.", { exact: true })).toBeVisible();
});

test("haftalık görünümden geçmiş miktar girilir, kısmi ve tamamlanan gün ayrılır", async ({ page }) => {
  await setup(page); await addHabit(page); await week(page);
  let row = page.getByRole("region", { name: "Kitap oku haftası", exact: true });
  await row.getByRole("button", { name: /26 Ekim Pazartesi · Kayıt yok/ }).click();
  await page.getByRole("button", { name: "Bu günün miktarını düzenle", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Günlük toplam (sayfa)", exact: true }).fill("5"); await saveAmount(page);
  await expect(row.getByRole("button", { name: /26 Ekim Pazartesi · Tamamlandı/ })).toBeVisible();
  await row.getByRole("button", { name: /27 Ekim Salı · Kayıt yok/ }).click();
  await page.getByRole("button", { name: "Bu günün miktarını düzenle", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Günlük toplam (sayfa)", exact: true }).fill("2"); await saveAmount(page);
  await expect(row.getByRole("button", { name: /27 Ekim Salı · Kayıt var/ })).toBeVisible();
  await expect(row.getByRole("button", { name: /29 Ekim Perşembe · Gelecek gün/ })).toBeDisabled();
  await page.getByRole("button", { name: "Önceki hafta", exact: true }).click();
  await expect(page.getByRole("region", { name: "Kitap oku haftası", exact: true }).locator(".week-cell.done")).toHaveCount(0);
  await page.getByRole("button", { name: "Bu haftaya dön", exact: true }).click();
  row = page.getByRole("region", { name: "Kitap oku haftası", exact: true });
  await expect(row.locator(".week-cell.done")).toHaveCount(1);
});

test("erken dönüş geçen mola gününü haftalık geçmişte tutar", async ({ page }) => {
  await setup(page); await addHabit(page); await pause(page, "2026-10-28", "2026-10-30");
  await page.clock.fastForward(86400000);
  await page.getByRole("button", { name: "Bugün devam et", exact: true }).click();
  await week(page);
  const row = page.getByRole("region", { name: "Kitap oku haftası", exact: true });
  await expect(row.getByRole("button", { name: /28 Ekim Çarşamba · Planlı mola/ })).toBeVisible();
  await expect(row.getByRole("button", { name: /29 Ekim Perşembe · Kayıt yok/ })).toBeVisible();
});

test("yeni mola ve haftalık alanlar JSON birleştirmede ve çevrimdışı korunur", async ({ page, context }) => {
  await setup(page); await addHabit(page); await recordDay(page, "2026-10-28", "5");
  await pause(page, "2026-10-28", "2026-10-30");
  await nav(page, "Profil");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON yedek al", exact: true }).click();
  const backup = await downloadPromise;
  await page.locator('input[type="file"]').setInputFiles((await backup.path())!);
  await expect(page.getByRole("dialog")).toContainText("1 planlı mola bulundu.");
  const before = page.waitForEvent("download"); await page.getByRole("button", { name: "Önce mevcut yedeği indir", exact: true }).click(); await before;
  await page.getByRole("button", { name: "Onayla ve içe aktar", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await nav(page, "Bugün");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true); await page.reload();
  await expect(page.getByText("Planın bugün molada", { exact: true })).toBeVisible();
  await expect(page.locator(".weekly-personal-goal")).toContainText("1 / 3 gün tamamlandı");
  await page.getByRole("button", { name: "Bugün devam et", exact: true }).click();
  await expect(page.locator(".personal-task.done")).toHaveCount(0);
  await context.setOffline(false);
});

test("haftalık görünüm ve mola 320/390/1440 px genişlikte taşmaz", async ({ page }) => {
  await setup(page); await addHabit(page); await recordDay(page, "2026-10-26", "5");
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 }); await nav(page, "Bugün");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await week(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/flexible-week-mobile.png", fullPage: true });
  await page.getByRole("button", { name: /Kitap oku · 28 Ekim Çarşamba/ }).click();
  await page.getByRole("button", { name: "Bu günün günlük notunu aç", exact: true }).click();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Kapat", exact: true })).toBeFocused();
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("hatalı mola aralığı açıklanır ve kaydedilemez", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Planlı mola ekle", exact: true }).click();
  await page.getByLabel("Mola başlangıcı", { exact: true }).fill("2026-10-30");
  await page.getByLabel("Mola bitişi (dahil)", { exact: true }).fill("2026-10-29");
  await expect(page.getByText("Bitiş tarihi başlangıçtan önce olamaz.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Molayı kaydet", exact: true })).toBeDisabled();
  await page.getByLabel("Mola bitişi (dahil)", { exact: true }).fill("2026-10-31");
  await page.getByRole("button", { name: "Molayı kaydet", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("Bir molan planlandı", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Molayı iptal et", exact: true }).click();
  await expect(page.getByText("Bir molan planlandı", { exact: true })).toHaveCount(0);
});

test("yalnız haftalık hedef tamamlandığında boş plan yeniden görev dayatmaz", async ({ page }) => {
  await page.clock.install({ time: new Date(2026, 9, 28, 12, 5) });
  await page.goto("/");
  await page.getByRole("button", { name: "Seçimi temizle", exact: true }).click();
  await page.getByRole("button", { name: /Küçük bir adımla başlayalım/ }).click();
  await addHabit(page);
  for (const date of ["2026-10-26", "2026-10-27", "2026-10-28"]) await recordDay(page, date, "5");
  await page.clock.fastForward(86400000);
  await expect(page.getByText("Bu haftanın kişisel hedefi tamam.", { exact: false })).toBeVisible();
  await expect(page.locator(".personal-task")).toHaveCount(0);
  await expect(page.locator(".weekly-personal-goal")).toContainText("3 / 3 gün tamamlandı");
});

test("süreli plan biter, çizelge korunur ve süre kaldırılabilir", async ({page}) => {
  await page.setViewportSize({width:320,height:800});
  await setup(page);
  await addHabit(page);
  await recordDay(page,"2026-10-28","6");
  await nav(page,"Alışkanlıklar");
  const card = page.locator(".personal-habit");
  await card.getByText("Düzenle").click();
  const modal = page.getByRole("dialog");
  await modal.getByRole("button",{name:"7 gün",exact:true}).click();
  const end = modal.getByLabel("Bitiş tarihi (isteğe bağlı)");
  await expect(end).toHaveValue("2026-11-01");
  await end.fill("2026-10-25");
  await expect(modal.getByText("Kişisel alışkanlığı kaydet")).toBeDisabled();
  await end.fill("2026-10-28");
  await saveHabit(page);
  await nav(page,"Bugün");
  await page.clock.fastForward(86400000);
  await expect(page.locator(".weekly-personal-goal")).toHaveCount(0);
  await nav(page,"Alışkanlıklar");
  await page.getByText(/Süresi dolanlar/).click();
  await card.getByText("İlerlemem").click();
  await expect(modal.getByRole("heading",{name:"1 gün hedefe ulaştın"})).toBeVisible();
  await expect(modal.locator(".history-weeks > div")).toHaveCount(8);
  expect(await modal.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await card.getByText("Düzenle").click();
  await modal.getByText("Tarihi kaldır").click();
  await saveHabit(page);
  await page.reload();
  await nav(page,"Bugün");
  await expect(page.locator(".weekly-personal-goal")).toContainText("1 / 3 gün");
});

test("kişisel karttan plansız geçmiş güne kayıt ve eski döneme geçiş", async ({page}) => {
  await page.setViewportSize({width:320,height:800});
  await setup(page);
  await addHabit(page,false);
  await nav(page,"Alışkanlıklar");
  const card = page.locator(".personal-habit");
  await card.getByRole("button",{name:"Düzenle",exact:true}).click();
  await page.getByLabel("Başlangıç tarihi",{exact:true}).fill("2026-07-01");
  await saveHabit(page);
  await card.getByRole("button",{name:"Kayıt gir",exact:true}).click();
  await page.getByLabel("Kişisel kayıt tarihi").fill("2026-08-25");
  await page.getByLabel("Günlük toplam (sayfa)").fill("5");
  await saveAmount(page);
  await card.getByRole("button",{name:"İlerlemem",exact:true}).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button",{name:"Önceki 8 hafta"}).click();
  await expect(dialog.locator(".history-weeks")).toContainText("1 gün");
  await expect(dialog.getByRole("button",{name:"Önceki 8 hafta"})).toBeDisabled();
  await dialog.getByRole("button",{name:"Sonraki 8 hafta"}).click();
  await expect(dialog.getByRole("button",{name:"Sonraki 8 hafta"})).toBeDisabled();
  expect(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("yaklaşan plan ve haftalık kart uygun günleri molaya göre gösterir", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await setup(page);
  await addHabit(page);
  await recordDay(page, "2026-10-28", "5");
  await pause(page, "2026-10-30", "2026-11-01");
  const goal = page.locator(".weekly-personal-goal");
  await expect(goal).toContainText("Bu hafta planda 1 uygun gün var");
  await expect(goal).toContainText("1 gün daha gerekiyor");
  await page.getByRole("button", { name: "Önümüzdeki 7 gün" }).click();
  const modal = page.getByRole("dialog", { name: "Önümüzdeki 7 gün" });
  const picker = modal.getByRole("group", { name: "Plan günü" });
  await expect(picker.getByRole("button")).toHaveCount(7);
  await expect(modal.locator(".upcoming-details")).not.toContainText("Kitap oku");
  await picker.getByRole("button", { name: /29 Ekim Perşembe/ }).click();
  await expect(modal.locator(".upcoming-details")).toContainText("Kitap oku");
  await picker.getByRole("button", { name: /30 Ekim Cuma/ }).click();
  await expect(modal.locator(".upcoming-details")).toContainText("Planlı mola");
  await expect(modal.locator(".upcoming-details li")).toHaveCount(0);
  expect(await modal.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Önümüzdeki 7 gün" })).toBeFocused();
});

test("tek alışkanlığa ara verilir ve diğer adımlar kalır", async ({page}) => {
  await page.setViewportSize({width:320,height:800});
  await setup(page);
  await addHabit(page);
  await nav(page,"Alışkanlıklar");
  const control = page.getByRole("region",{name:"Kitap oku için mola", exact:true});
  await control.getByRole("button",{name:"Ara ver", exact:true}).click();
  const dialog = page.getByRole("dialog",{name:"Kitap oku için mola"});
  await dialog.getByRole("button",{name:"Molayı kaydet", exact:true}).click();
  await expect(dialog).toHaveCount(0);
  await expect(control).toContainText("Bu alışkanlık bugün molada");
  await nav(page,"Bugün");
  await expect(page.locator(".personal-task")).toHaveCount(0);
  await expect(page.locator(".task-row").first()).toBeVisible();
  await expect(page.locator(".weekly-personal-goal")).toContainText("Bu hafta planda 2 uygun gün var");
  await page.getByRole("button",{name:"Önümüzdeki 7 gün"}).click();
  await expect(page.getByRole("list",{name:"Moladaki alışkanlıklar"})).toContainText("Kitap oku");
  await page.keyboard.press("Escape");
  await nav(page,"Alışkanlıklar");
  await control.getByRole("button",{name:"Bugün devam et", exact:true}).click();
  await nav(page,"Bugün");
  await expect(page.locator(".personal-task")).toBeVisible();
});

test("hızlı tamamlama geri alındığında kart ve önceki not geri gelir", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await setup(page);
  await addHabit(page, false);
  await page.getByRole("button", { name: "Kitap oku kaydını düzenle" }).click();
  await page.getByLabel("Günlük toplam (sayfa)").fill("2");
  await page.getByLabel("Alışkanlık notu (isteğe bağlı)").fill("İlk iki sayfa");
  await saveAmount(page);
  await page.getByRole("button", { name: "5 sayfa hedefine tamamla" }).click();
  await expect(page.locator(".personal-task")).toHaveCount(0);
  await page.getByRole("button", { name: "Kişisel kaydı geri al" }).click();
  await expect(page.locator(".personal-task")).toContainText("2 / 5 sayfa");
  await expect(page.getByText("Kişisel kayıt geri alındı.")).toBeVisible();
  await page.getByRole("button", { name: "Bildirimi kapat" }).click();
  await page.getByRole("button", { name: "Kitap oku kaydını düzenle" }).click();
  await expect(page.getByLabel("Alışkanlık notu (isteğe bağlı)")).toHaveValue("İlk iki sayfa");
});
