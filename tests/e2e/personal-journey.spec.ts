import { test, expect, type Page } from "@playwright/test";

async function setup(page: Page) {
  await page.clock.install({ time: new Date(2026, 9, 25, 12, 5) });
  await page.goto("/");
  await page
    .getByRole("button", { name: /Küçük bir adımla başlayalım/ })
    .click();
}
async function nav(page: Page, name: string) {
  const navigation =
    (page.viewportSize()?.width ?? 390) > 760
      ? page.locator(".desktop-nav")
      : page.getByRole("navigation", { name: "Ana navigasyon" });
  await navigation.getByRole("button", { name, exact: true }).click();
}
async function saveReflection(page: Page) {
  await page
    .getByRole("button", { name: "Günlük değerlendirmeyi kaydet", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function saveAmount(page: Page) {
  await page
    .getByRole("button", { name: "Günlük miktarı kaydet", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
async function addReading(page: Page) {
  await nav(page, "Alışkanlıklar");
  await page
    .getByRole("button", { name: "Kendi alışkanlığını ekle", exact: true })
    .click();
  await page.getByRole("button", { name: "Kitap oku", exact: true }).click();
  await page.getByLabel("Plan saati", { exact: true }).fill("12:00");
  await page
    .getByRole("button", { name: "Kişisel alışkanlığı kaydet", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await nav(page, "Bugün");
}
async function calendar(page: Page) {
  await nav(page, "Gelişim");
  await page
    .getByRole("button", { name: "Takvim ve günlük", exact: true })
    .click();
}
async function data(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open("aliskan-local", 1);
      request.onsuccess = () => resolve(request.result);
    });
    return new Promise<any>((resolve) => {
      const request = db.transaction("app").objectStore("app").get("state");
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
    });
  });
}

test("kişisel alışkanlık aynı günlük ve tek adım planına katılır", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await expect(page.locator(".task-row")).toHaveCount(4);
  await expect(page.locator(".personal-task")).toContainText(
    "Akşam çayımı hazırladıktan sonra",
  );
  await page.getByRole("button", { name: "Tek adım", exact: true }).click();
  await expect(page.locator(".task-row")).toHaveCount(1);
  await expect(page.locator(".task-row")).toContainText("Kitap oku");
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await expect(
    page.getByRole("progressbar", { name: "Kitap oku kayıt ilerlemesi" }),
  ).toHaveAttribute("aria-valuenow", "20");
  await page.reload();
  await expect(page.locator(".personal-task")).toContainText(
    "Kayıt: 1 / 5 sayfa",
  );
  await page.screenshot({
    path: "test-results/personal-focus-mobile.png",
    fullPage: true,
  });
});

test("günlük toplam aynı kaydı günceller, hedef değişse de eski birim korunur", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "Kitap oku kaydını düzenle", exact: true })
    .click();
  await page.getByLabel("Günlük toplam (sayfa)").fill("5");
  await page
    .getByLabel("Alışkanlık notu (isteğe bağlı)")
    .fill("Güzel bir bölüm okudum.");
  await saveAmount(page);
  await page.getByRole("button", { name: "Tüm adımlar", exact: true }).click();
  await expect(page.locator(".personal-task.done")).toContainText(
    "5 / 5 sayfa",
  );
  await nav(page, "Alışkanlıklar");
  await page
    .locator(".personal-habit")
    .getByRole("button", { name: "Düzenle", exact: true })
    .click();
  await page.getByLabel("Günlük hedef", { exact: true }).fill("20");
  await page
    .getByRole("combobox", { name: "Hedef birimi", exact: true })
    .selectOption("dk");
  await page
    .getByRole("button", { name: "Kişisel alışkanlığı kaydet", exact: true })
    .click();
  await nav(page, "Bugün");
  await expect(page.locator(".personal-task.done")).toContainText(
    "5 / 5 sayfa",
  );
  const state = await data(page);
  expect(state.personalEntries).toHaveLength(1);
  expect(state.personalEntries[0]).toMatchObject({
    target: 5,
    unit: "sayfa",
    note: "Güzel bir bölüm okudum.",
  });
});

test("iki sekmedeki kişisel artış kaybolmaz", async ({ page, context }) => {
  await setup(page);
  await addReading(page);
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator(".personal-task")).toBeVisible();
  await Promise.all([
    page.getByRole("button", { name: "+1 sayfa kaydet", exact: true }).click(),
    second
      .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
      .click(),
  ]);
  await expect(page.locator(".personal-task")).toContainText(
    "Kayıt: 2 / 5 sayfa",
  );
  await expect(second.locator(".personal-task")).toContainText(
    "Kayıt: 2 / 5 sayfa",
  );
});

test("arşiv günlük planı kaldırır, takvimde geçmiş korunur ve geri açılır", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
  await nav(page, "Alışkanlıklar");
  await page
    .locator(".personal-habit")
    .getByRole("button", { name: "Arşivle", exact: true })
    .click();
  await nav(page, "Bugün");
  await expect(page.locator(".personal-task")).toHaveCount(0);
  await calendar(page);
  const state = await data(page);
  await page
    .getByLabel("Takvimde göster")
    .selectOption(state.personalHabits[0].id);
  await expect(page.locator(".journey-record")).toContainText("1 / 5 sayfa");
  await nav(page, "Alışkanlıklar");
  await page.getByText("Arşiv (1) · Geçmişin korunur", { exact: true }).click();
  await page
    .getByRole("button", { name: "Yeniden etkinleştir", exact: true })
    .click();
  await nav(page, "Bugün");
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
});

test("günlük notu varsayılan his üretmez, aynı gün güncellenir", async ({
  page,
}) => {
  await setup(page);
  await page
    .getByRole("button", { name: "Günlük notu ekle", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Günlük değerlendirmeyi kaydet" }),
  ).toBeDisabled();
  await expect(
    page.locator(".mood-options button[aria-pressed=true]"),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("Kısa okumam iyi geldi.");
  await saveReflection(page);
  expect((await data(page)).reflections[0].mood).toBeNull();
  await page
    .getByRole("button", { name: "Günlük notunu düzenle", exact: true })
    .click();
  await page.getByRole("button", { name: "İyi", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("Bugün kendime zaman ayırdım.");
  await page
    .getByText("Yarını kolaylaştır (isteğe bağlı)", { exact: true })
    .click();
  await page
    .getByLabel("Sonraki küçük adımım", { exact: true })
    .fill("Kitabımı masaya koyacağım.");
  await saveReflection(page);
  await page.reload();
  await expect(
    page.getByText("Bugün kendime zaman ayırdım.", { exact: true }),
  ).toBeVisible();
  expect((await data(page)).reflections).toHaveLength(1);
  await calendar(page);
  await expect(page.locator(".reflection-detail")).toContainText("Hissim: İyi");
  await expect(page.locator(".reflection-detail")).toContainText(
    "Kitabımı masaya koyacağım.",
  );
});

test("gece yarısında açık günlük başladığı güne kaydedilir", async ({
  page,
}) => {
  await page.clock.install({ time: new Date(2026, 9, 25, 23, 59) });
  await page.goto("/");
  await page
    .getByRole("button", { name: /Küçük bir adımla başlayalım/ })
    .click();
  await page
    .getByRole("button", { name: "Günlük notu ekle", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("Pazar gecesinin notu.");
  await page.clock.fastForward(120000);
  await expect(page.getByRole("dialog")).toContainText("2026-10-25");
  await saveReflection(page);
  expect((await data(page)).reflections[0].date).toBe("2026-10-25");
  await calendar(page);
  await page.getByRole("button", { name: /25 Ekim Pazar/ }).click();
  await expect(page.locator(".reflection-detail")).toContainText(
    "Pazar gecesinin notu.",
  );
});

test("başlangıç tarihi ileri taşınsa da geçmiş kayıt düzenlenir", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
  await nav(page, "Alışkanlıklar");
  await page
    .locator(".personal-habit")
    .getByRole("button", { name: "Düzenle", exact: true })
    .click();
  await page.getByLabel("Başlangıç tarihi", { exact: true }).fill("2026-10-26");
  await page
    .getByRole("button", { name: "Kişisel alışkanlığı kaydet", exact: true })
    .click();
  await calendar(page);
  await page
    .getByRole("button", { name: "Kitap oku kaydını düzenle", exact: true })
    .click();
  await page.getByLabel("Günlük toplam (sayfa)").fill("3");
  await saveAmount(page);
  await expect(page.locator(".journey-record")).toContainText("3 / 5 sayfa");
});

test("takvim boş günleri başarısız saymaz, filtre ve ay seçimi çalışır", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await calendar(page);
  await expect(
    page.getByRole("button", { name: /24 Ekim Cumartesi · Kayıt yok/ }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: /24 Ekim Cumartesi · Kayıt yok/ })
    .click();
  await page
    .getByRole("button", { name: "Bu güne not ekle", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("Dünkü kısa notum.");
  await saveReflection(page);
  await expect(
    page.getByRole("button", { name: /24 Ekim Cumartesi · Kayıt var/ }),
  ).toBeVisible();
  const state = await data(page);
  await page
    .getByLabel("Takvimde göster")
    .selectOption(state.personalHabits[0].id);
  await expect(
    page.getByRole("button", { name: /24 Ekim Cumartesi · Kayıt yok/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Önceki ay", exact: true }).click();
  await expect(page.locator(".calendar-month")).toContainText("Eylül 2026");
  await page.getByRole("button", { name: "Bugüne dön", exact: true }).click();
  await expect(page.locator(".calendar-month")).toContainText("Ekim 2026");
});

test("JSON ve CSV yeni kişisel kayıtları ve günlükleri dışa aktarır", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Günlük notu ekle", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("=FORMULA() Türkçe not");
  await saveReflection(page);
  await nav(page, "Profil");
  const jsonPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "JSON yedek al", exact: true })
    .click();
  const json = await jsonPromise;
  await page.locator('input[type="file"]').setInputFiles((await json.path())!);
  await expect(page.getByRole("dialog")).toContainText(
    "1 kişisel alışkanlık, 1 kişisel kayıt ve 1 günlük değerlendirme",
  );
  const before = page.waitForEvent("download");
  await page.getByRole("button", { name: "Önce mevcut yedeği indir" }).click();
  await before;
  await page
    .getByRole("button", { name: "Onayla ve içe aktar", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const state = await data(page);
  expect(state.personalHabits).toHaveLength(1);
  expect(state.personalEntries).toHaveLength(1);
  expect(state.reflections).toHaveLength(1);
  const csvPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Excel / CSV indir", exact: true })
    .click();
  const csv = await csvPromise;
  expect(csv.suggestedFilename()).toMatch(/\.csv$/);
  await expect(
    page.getByRole("heading", { name: "Profilin", exact: true }),
  ).toBeVisible();
});

test("yeni ekranlar dar mobilde ve masaüstünde taşmaz, klavye ile kullanılabilir", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "Kitap oku kaydını düzenle", exact: true })
    .click();
  await page.getByLabel("Günlük toplam (sayfa)").fill("5");
  await saveAmount(page);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await nav(page, "Bugün");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await calendar(page);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: "test-results/journey-mobile.png",
    fullPage: true,
  });
  await page
    .locator(".activity-calendar")
    .screenshot({ path: "test-results/journey-calendar.png" });
  await page
    .getByRole("button", { name: "Bu güne not ekle", exact: true })
    .click();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Kapat", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("yanlış günlük ve miktar kaydı diğer geçmişi etkilemeden silinebilir", async ({
  page,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Günlük notu ekle", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("Yanlış not");
  await saveReflection(page);
  await page
    .getByRole("button", { name: "Günlük notunu düzenle", exact: true })
    .click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Bu günlük notunu sil", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Günlük notu ekle", exact: true }),
  ).toBeVisible();
  expect((await data(page)).personalEntries).toHaveLength(1);
  await page
    .getByRole("button", { name: "Kitap oku kaydını düzenle", exact: true })
    .click();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Bu miktar kaydını sil", exact: true })
    .click();
  await expect(page.locator(".personal-task")).toContainText(
    "Kayıt: 0 / 5 sayfa",
  );
  expect((await data(page)).personalEntries).toHaveLength(0);
  expect((await data(page)).personalHabits).toHaveLength(1);
});

test("kişisel kayıt ve günlük çevrimdışı korunur", async ({
  page,
  context,
}) => {
  await setup(page);
  await addReading(page);
  await page
    .getByRole("button", { name: "+1 sayfa kaydet", exact: true })
    .click();
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".personal-task")).toContainText("1 / 5 sayfa");
  await page
    .getByRole("button", { name: "Günlük notu ekle", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Bugüne notum", exact: true })
    .fill("İnternetsiz bir not.");
  await saveReflection(page);
  await page.reload();
  await expect(
    page.getByText("İnternetsiz bir not.", { exact: true }),
  ).toBeVisible();
  await context.setOffline(false);
});

test("Hedefe tamamlama notu korur ve Türkçe arama doğru günü açar", async ({page}) => {
  await page.setViewportSize({width:320,height:780});
  await setup(page);
  await addReading(page);
  await page.getByRole("button",{name:"Kitap oku kaydını düzenle"}).click();
  await page.getByLabel("Günlük toplam (sayfa)").fill("2");
  await page.getByLabel("Alışkanlık notu (isteğe bağlı)").fill("Işık ve gölge");
  await saveAmount(page);
  await page.getByText("5 sayfa hedefine tamamla").click();
  await calendar(page);
  await page.getByLabel("Takvimde göster").selectOption({label:"Kitap oku"});
  await expect(page.getByText("Aylık toplam 5 sayfa")).toBeVisible();
  await page.getByLabel("Önceki ay").click();
  await page.getByText("Tüm aylarda ara").click();
  const input = page.getByLabel("Kayıtlarda ve notlarda ara");
  await input.fill("isik golge");
  await page.locator(".journal-search button").filter({hasText:"Işık ve gölge"}).click();
  await expect(page.locator(".day-details h3")).toBeFocused();
  await expect(page.locator(".day-details")).toContainText("Işık ve gölge");
  await expect(page.locator(".day-details")).toContainText("5 / 5 sayfa");
  await input.fill("zzzz");
  await expect(page.getByText(/Eşleşme yok/)).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
