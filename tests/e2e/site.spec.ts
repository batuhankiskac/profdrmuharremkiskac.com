import { expect, test, type Page } from "@playwright/test";

test("ana sayfa ve temel navigasyon erişilebilir", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: /Sağlıklı Bir Yaşam İçin/ }),
  ).toBeVisible();
  if (isMobile) {
    await page.getByRole("button", { name: "Menü", exact: true }).click();
  }
  const navigation = page.getByRole("navigation", { name: "Ana menü" });
  await expect(navigation).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Hizmetler", exact: true }),
  ).toBeVisible();
});

test("public içerik sayfaları yükleniyor metnine bağımlı değil", async ({
  page,
}) => {
  for (const path of ["/makaleler", "/hizmetler", "/videolar"]) {
    await page.goto(path);
    await expect(page.getByText("İçerik hazırlanıyor…")).toHaveCount(0);
    await expect(page.locator("main h1")).toBeVisible();
  }
});

test("mobil menü Escape ile kapanır", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Yalnız mobil projede çalışır.");
  await page.goto("/");
  const menuButton = page.locator('button[aria-controls="primary-navigation"]');
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
});

test("analiz tercihi saklanır", async ({ page }) => {
  await page.goto("/");
  const banner = page.getByRole("complementary", {
    name: "Çerez tercihleri",
  });
  await expect(banner).toBeVisible();
  await page.getByRole("button", { name: "Reddet" }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(banner).toHaveCount(0);
  await page.getByRole("button", { name: "Çerez tercihleri" }).click();
  await expect(page.getByRole("dialog", { name: "Çerez tercihleri" })).toBeVisible();
});

test("çerez paneli Escape ile kapanır ve odağı geri verir", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("analytics-consent", "rejected"));
  await page.reload();
  const trigger = page.getByRole("button", { name: "Çerez tercihleri" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Çerez tercihleri" });
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  await expect(dialog.getByRole("button", { name: "Kapat" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test("içeriğe atla bağlantısı ana içeriğe odaklanır", async ({ page }) => {
  await page.goto("/hizmetler");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "İçeriğe atla" });
  await expect(skipLink).toBeFocused();
  await expect(skipLink).toHaveAttribute("href", "#main-content");
});

test("gizlilik sayfası KVKK metnini ve veri sorumlusunu gösterir", async ({
  page,
}) => {
  await page.goto("/gizlilik");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Gizlilik ve Çerez Politikası / KVKK Aydınlatma Metni",
    }),
  ).toBeVisible();
  await expect(page.getByText("Bu metin bir şablondur.")).toHaveCount(0);
  await expect(page.getByText("kampanyasının numarası")).toBeVisible();
});

test("consent varsayılanı reddedilmiş başlar; GTM kabul edilene kadar yüklenmez", async ({
  page,
}) => {
  await page.goto("/iletisim");
  await page.waitForFunction(() =>
    (window.dataLayer ?? []).some(
      (entry) =>
        typeof entry === "object" &&
        entry !== null &&
        (entry as ArrayLike<unknown>)[0] === "consent" &&
        (entry as ArrayLike<unknown>)[1] === "default",
    ),
  );
  await expect(
    page.locator('script[src*="googletagmanager.com/gtm.js"]'),
  ).toHaveCount(0);
  const consentDefault = await page.evaluate(() => {
    const entry = (window.dataLayer ?? []).find(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        (item as ArrayLike<unknown>)[0] === "consent" &&
        (item as ArrayLike<unknown>)[1] === "default",
    ) as ArrayLike<unknown> | undefined;
    return entry?.[2];
  });
  expect(consentDefault).toMatchObject({ ad_storage: "denied" });

  // Bağlantının açılmasını engelleyip yalnız olayı doğrula.
  await page.evaluate(() =>
    document.addEventListener("click", (event) => event.preventDefault()),
  );
  await page
    .getByRole("main")
    .getByRole("link", { name: "WhatsApp üzerinden yaz" })
    .click();
  const events = await page.evaluate(() =>
    (window.dataLayer ?? []).filter(
      (entry) => (entry as { event?: string }).event === "contact_click",
    ),
  );
  expect(events).toContainEqual(
    expect.objectContaining({ contact_method: "whatsapp" }),
  );
});

test("kabul edilene kadar GTM betiği eklenmez, kabulden sonra eklenir", async ({
  page,
}) => {
  await page.goto("/");
  const gtmScript = page.locator('script[src*="googletagmanager.com/gtm.js"]');
  await expect(page.getByRole("button", { name: "Kabul Et" })).toBeVisible();
  await expect(gtmScript).toHaveCount(0);
  await page.getByRole("button", { name: "Kabul Et" }).click();
  await expect(gtmScript).toHaveCount(1);
});

test("BH-40 eşleşmeyen adreste çerez tercihleri açılır", async ({ page }) => {
  await page.goto("/olmayan-sayfa");
  await page.getByRole("button", { name: "Çerez tercihleri" }).click();
  await expect(page.getByRole("dialog", { name: "Çerez tercihleri" })).toBeVisible();
});

test("BH-41 diğer sekmede izin güncellemesi GTM'den önce yazılır", async ({
  context,
  page,
}) => {
  await context.route(/googletagmanager\.com/, (route) => route.abort());
  const other = await context.newPage();
  await other.goto("/hakkinda");
  await expect(other.getByRole("button", { name: "Kabul Et" })).toBeVisible();
  await page.goto("/iletisim");
  await page.getByRole("button", { name: "Kabul Et" }).click();
  await expect(other.locator('script[src*="gtm.js"]')).toHaveCount(1);
  const order = await other.evaluate(() =>
    (window.dataLayer ?? []).map((entry) => {
      const item = entry as { event?: string } & ArrayLike<unknown>;
      return item.event ?? `${item[0]}:${item[1]}`;
    }),
  );
  expect(order.indexOf("consent:update")).toBeGreaterThan(-1);
  expect(order.indexOf("consent:update")).toBeLessThan(order.indexOf("gtm.js"));
});

test("BH-82 kaydırılmamış bölümler yazdırılırken görünür", async ({ page }) => {
  await page.goto("/gizlilik");
  const last = page.locator("[data-reveal]").last();
  const opacity = () => last.evaluate((element) => getComputedStyle(element).opacity);
  await expect.poll(opacity).toBe("0");
  await page.evaluate(() => window.dispatchEvent(new Event("beforeprint")));
  expect(await opacity()).toBe("1");
});

test("BH-130 klavye odağı mobil çubuğun altında kalmaz", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Çubuk yalnız mobilde görünür");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/hakkinda");
  await page.getByRole("button", { name: "Reddet" }).click();
  const hidden: string[] = [];
  for (let step = 0; step < 60; step++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const link = document.activeElement;
      if (!link?.closest("footer")) return null;
      const bar = document.querySelector('a[aria-label="Hemen ara"]')!.parentElement!;
      return {
        text: link.textContent ?? "",
        covered: link.getBoundingClientRect().bottom > bar.getBoundingClientRect().top,
      };
    });
    if (state?.covered) hidden.push(state.text);
    if (state?.text === "Yukarı dön") break;
  }
  expect(hidden).toEqual([]);
});

test("aktif sayfa bağlantısı işaretlenir", async ({ page, isMobile }) => {
  await page.goto("/hizmetler");
  if (isMobile) {
    await page.getByRole("button", { name: "Menü", exact: true }).click();
  }
  const navigation = page.getByRole("navigation", { name: "Ana menü" });
  await expect(
    navigation.getByRole("link", { name: "Hizmetler", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    navigation.getByRole("link", { name: "Ana Sayfa", exact: true }),
  ).not.toHaveAttribute("aria-current", "page");
});

test("anonim admin isteği login sayfasına yönlenir", async ({ page }) => {
  await page.goto("/admin/hizmetler");
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole("heading", { name: "Admin Girişi" }),
  ).toBeVisible();
});

test("sahte admin cookie'si sunucu doğrulamasını geçemez", async ({
  context,
  page,
}) => {
  await context.addCookies([
    {
      name: "admin_session",
      value: "sahte-session",
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Strict",
    },
  ]);
  await page.goto("/admin/hizmetler");
  await expect(page).toHaveURL(/\/login$/);
});

test("sitemap olmayan video detay rotaları üretmez", async ({ request }) => {
  const response = await request.get("/sitemap.xml");
  expect(response.ok()).toBeTruthy();
  const body = await response.text();
  expect(body).not.toMatch(/\/videolar\/[^<]+/);
});

test("temel güvenlik başlıkları gönderilir", async ({ request }) => {
  const response = await request.get("/");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("SAMEORIGIN");
  expect(response.headers()["content-security-policy"]).toContain(
    "default-src 'self'",
  );
});

const adminCredentialsAvailable = Boolean(
  process.env.E2E_ADMIN_EMAIL && process.env.E2E_ADMIN_PASSWORD,
);

// Test yarıda kalsa bile oluşturulan geçici hizmetler arayüzden silinir.
async function deleteServicesMatching(page: Page, title: string) {
  await page.goto("/admin/hizmetler");
  if (!/\/admin\/hizmetler$/.test(page.url())) return;
  const items = page.getByRole("article").filter({ hasText: title });
  for (let attempt = 0; attempt < 5 && (await items.count()) > 0; attempt++) {
    const remaining = await items.count();
    page.once("dialog", (dialog) => dialog.accept());
    await items.first().getByRole("button", { name: "Sil" }).click();
    await expect(items).toHaveCount(remaining - 1);
  }
}

test("admin login, hizmet CRUD ve logout akışı", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "Paylaşılan veriyi değiştirdiği için yalnız desktop projesinde çalışır.",
  );
  test.skip(
    !adminCredentialsAvailable,
    "Firebase admin E2E bilgileri tanımlı değil.",
  );

  const uniqueTitle = `E2E Hizmet ${Date.now()}`;
  const updatedTitle = `${uniqueTitle} Güncel`;

  await page.goto("/login");
  await page.getByLabel("E-posta").fill(process.env.E2E_ADMIN_EMAIL!);
  await page.getByLabel("Şifre").fill(process.env.E2E_ADMIN_PASSWORD!);
  await page.getByRole("button", { name: "Giriş Yap" }).click();
  await expect(page).toHaveURL(/\/admin\/hizmetler$/);

  try {
    await page.getByRole("link", { name: "Yeni Hizmet Ekle" }).click();
    await page.getByLabel("Başlık").fill(uniqueTitle);
    await page
      .getByLabel("Açıklama (Markdown)")
      .fill("Playwright tarafından oluşturulan geçici hizmet.");
    await page.getByRole("button", { name: "Kaydet" }).click();
    await expect(page.getByRole("heading", { name: uniqueTitle })).toBeVisible();

    const createdItem = page
      .getByRole("article")
      .filter({ hasText: uniqueTitle });
    await createdItem.getByRole("link", { name: "Düzenle" }).click();
    await page.getByLabel("Başlık").fill(updatedTitle);
    await page.getByRole("button", { name: "Güncelle" }).click();
    await expect(
      page.getByRole("heading", { name: updatedTitle }),
    ).toBeVisible();

    const updatedItem = page
      .getByRole("article")
      .filter({ hasText: updatedTitle });
    page.once("dialog", (dialog) => dialog.accept());
    await updatedItem.getByRole("button", { name: "Sil" }).click();
    await expect(
      page.getByRole("heading", { name: updatedTitle }),
    ).toHaveCount(0);
  } finally {
    // Güncellenmiş başlık da benzersiz öneki içerir.
    await deleteServicesMatching(page, uniqueTitle);
  }

  await page.getByRole("button", { name: "Çıkış Yap" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("BH-220 sabit öğeler yazdırılan sayfayı kapatmaz", async ({ page }) => {
  await page.goto("/hakkinda");
  await expect(page.getByRole("button", { name: "Kabul Et" })).toBeVisible();
  await page.emulateMedia({ media: "print" });
  // A4 is narrower than the breakpoint of the mobile call bar.
  await page.setViewportSize({ width: 794, height: 1123 });
  const fixed = () => page.evaluate(() =>
    [...document.querySelectorAll("body *")]
      .filter((element) => {
        const { position, visibility } = getComputedStyle(element);
        return (
          position === "fixed" &&
          visibility === "visible" &&
          element.getClientRects().length > 0
        );
      })
      .map((element) => element.textContent),
  );
  // Polled: the menu closes with a transition when the width changes.
  await expect.poll(fixed).toEqual([]);
});

test("BH-221 menü düğmesi yüksek karşıtlık modunda görünür", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Düğme yalnız dar ekranda görünür");
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/hakkinda");
  const [bar, background] = await page.evaluate(() => [
    getComputedStyle(document.querySelector('header button[aria-expanded] span')!).backgroundColor,
    getComputedStyle(document.body).backgroundColor,
  ]);
  expect(bar).not.toBe(background);
});

test("BH-222 çerez paneli gizlilik sayfasına gidince kapanır", async ({ page }) => {
  await page.goto("/hakkinda");
  await page.getByRole("button", { name: "Reddet" }).click();
  await page.getByRole("button", { name: "Çerez tercihleri" }).click();
  const dialog = page.getByRole("dialog", { name: "Çerez tercihleri" });
  await dialog.getByRole("link", { name: "Gizlilik ve Çerez Politikası" }).click();
  await expect(page).toHaveURL(/\/gizlilik$/);
  await expect(dialog).toHaveCount(0);
});

test("BH-260 büyük yazı tipinde menü ve arama düğmeleri ekranda kalır", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Dar ekran düzeni");
  for (const [width, fontSize] of [[360, 24], [390, 32], [320, 32], [240, 16]]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/");
    await page.addStyleTag({ content: `html { font-size: ${fontSize}px !important }` });
    const size = await page.evaluate(() => {
      const right = (selector: string) =>
        document.querySelector(selector)!.getBoundingClientRect().right;
      return {
        menu: document.querySelector("header button[aria-expanded]")!.getBoundingClientRect().width,
        right: Math.max(right("header button[aria-expanded] span"), right('main a[href^="tel:"]')),
      };
    });
    expect(size.menu, `${width}px`).toBe(44);
    expect(size.right, `${width}px`).toBeLessThanOrEqual(width);
  }
});

test("BH-261 yatay telefonda çerez düğmeleri görünür", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Dar ekran düzeni");
  for (const [width, height] of [[568, 232], [568, 320], [667, 280], [667, 375]]) {
    await page.setViewportSize({ width, height });
    await page.goto("/hakkinda");
    for (const name of ["Reddet", "Kabul Et"]) {
      const button = page.getByRole("button", { name });
      await expect(button).toBeVisible();
      await page.waitForTimeout(700); // entry animation
      const reachable = await button.evaluate((element) => {
        const { left, top, width, height } = element.getBoundingClientRect();
        return [top + 4, top + height - 4].every((y) =>
          element.contains(document.elementFromPoint(left + width / 2, y)),
        );
      });
      expect(reachable, `${width}x${height} ${name}`).toBe(true);
    }
  }
});

test("BH-262 klavye odağı çerez bandının altında kalmaz", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Kabul Et" })).toBeVisible();
  const covered: string[] = [];
  for (let step = 0; step < 60; step++) {
    await page.keyboard.press("Tab");
    const state = await page.evaluate(() => {
      const element = document.activeElement!;
      if (element.closest("aside")) return "end";
      if (!element.closest("main")) return null;
      const { left, top, width, height } = element.getBoundingClientRect();
      const hit = document.elementFromPoint(left + width / 2, top + height / 2);
      return hit?.closest("aside") ? element.textContent : null;
    });
    if (state === "end") break;
    if (state) covered.push(state);
  }
  expect(covered).toEqual([]);
});

test("BH-263 harita düğmesi büyük yazı tipinde çerçevede kalır", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Dar ekran düzeni");
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/iletisim");
  await page.getByRole("button", { name: "Reddet" }).click();
  await page.addStyleTag({ content: "html { font-size: 32px !important }" });
  const button = page.getByRole("button", { name: "Haritayı göster" });
  const inside = await button.evaluate((element) => {
    const frame = element.parentElement!.parentElement!.getBoundingClientRect();
    return element.getBoundingClientRect().bottom <= frame.bottom;
  });
  expect(inside).toBe(true);
  await button.click();
  const box = await page.locator("main iframe").boundingBox();
  expect(box!.height).toBeGreaterThan(300);
});
