// Bugs found by the independent review of the counter, related links, login
// and uploads (BH-140 to BH-145).
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sisterSiteFor } from "@/data/sister-sites";
import { relatedArticles } from "@/lib/related";
import { serviceForTopic } from "@/lib/service-match";

vi.mock("server-only", () => ({}));
vi.mock("@/firebase/config", () => ({ auth: null }));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminStorage: () => ({ bucket: () => ({ name: "b", file: () => ({ save: vi.fn() }) }) }),
}));

function browser(referrer: string, historyLength = 1) {
  const sent: { event: string; source: string }[] = [];
  const target = new EventTarget();
  const document = Object.assign(target, { referrer, prerendering: false });
  const stored = new Map<string, string>();
  vi.stubGlobal("window", {
    history: { length: historyLength },
    sessionStorage: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
    location: new URL("https://profdrmuharremkiskac.com/hakkinda"),
  });
  vi.stubGlobal("document", document);
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    sent.push(JSON.parse(init.body));
  });
  return { sent, document };
}

describe("anonymous visit counter", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("counts a visit from another site", async () => {
    const { sent } = browser("https://www.google.com/");
    (await import("@/lib/contact-beacon")).trackLandingOnce();
    expect(sent).toMatchObject([{ event: "landing", source: "organic" }]);
  });

  it("BH-140 does not count an own link opened in a new tab as a visit", async () => {
    const { sent } = browser("https://profdrmuharremkiskac.com/");
    const beacon = await import("@/lib/contact-beacon");
    beacon.trackLandingOnce();
    expect(sent).toEqual([]);
    beacon.sendContactEvent("phone");
    expect(sent).toMatchObject([{ event: "phone" }]);
  });

  it("BH-210 counts the visit when the first page was left before its script ran", async () => {
    const { sent } = browser("https://profdrmuharremkiskac.com/?gclid=x&gad_campaignid=77", 2);
    (await import("@/lib/contact-beacon")).trackLandingOnce();
    expect(sent).toMatchObject([{ event: "landing", source: "ads", campaign: "77" }]);
  });

  it("BH-210 a new tab stays uncounted after a reload of a later page", async () => {
    const { sent } = browser("https://profdrmuharremkiskac.com/");
    (await import("@/lib/contact-beacon")).trackLandingOnce();
    Object.assign(window.history, { length: 3 });
    vi.resetModules();
    (await import("@/lib/contact-beacon")).trackLandingOnce();
    expect(sent).toEqual([]);
  });

  it("BH-141 counts a prerendered page only when it is shown", async () => {
    const { sent, document } = browser("");
    document.prerendering = true;
    (await import("@/lib/contact-beacon")).trackLandingOnce();
    expect(sent).toEqual([]);
    document.prerendering = false;
    document.dispatchEvent(new Event("prerenderingchange"));
    expect(sent).toMatchObject([{ event: "landing", source: "direct" }]);
  });
});

it.each(["Okupasyonel Astım Nedir?", "Mesleki (Okupasyonel) Akciğer Hastalıkları"])(
  "BH-142 %s is not about cupping",
  (title) => {
    const services = ["kupa-tedavisi-hacamat", "dahili-hastaliklar"].map((slug) => ({
      id: slug, slug, title: slug,
    }));
    expect(serviceForTopic({ title }, services)?.slug).toBe("dahili-hastaliklar");
    expect(sisterSiteFor(title)).toBeNull();
    expect(sisterSiteFor("Kupa Tedavisi")?.name).toBe("Doktor Hacamat");
  },
);

it.each([
  ["Gut Diyeti: Ne Yenmeli?", "Gut Atağı"],
  ["B12 Vitamini", "B12 Eksikliği"],
  ["IBS Diyeti", "IBS Nedir?"],
])("BH-143 %s lists the older article on the same short topic", (title, expected) => {
  const all = ["Migren", "Uyku Apnesi", "Vertigo Nedir?", "Tip 1 Bir Bakış", expected].map(
    (t, id) => ({ id: String(id), title: t }),
  );
  expect(relatedArticles({ id: "x", title }, all)[0].title).toBe(expected);
});

it("BH-144 a lost connection during login is not reported as a wrong password", async () => {
  const { authErrorMessage } = await import("@/app/login/LoginForm");
  expect(authErrorMessage(new TypeError("Failed to fetch"))).toContain("Bağlantı hatası");
  expect(authErrorMessage(new Error("x"))).toContain("bilgilerinizi");
});

it("BH-145 a picture with too many pixels gets the matching message", async () => {
  const { uploadImage } = await import("@/lib/uploads");
  const bytes = await sharp({
    create: { width: 8064, height: 6048, channels: 3, background: "#abc" },
  }).jpeg().toBuffer();
  const file = new File([new Uint8Array(bytes)], "foto.jpg", { type: "image/jpeg" });
  await expect(uploadImage(file, "articles")).rejects.toThrow("çözünürlüğü çok yüksek");
});

describe("BH-180 short filler words do not decide which articles are related", () => {
  it.each([
    ["Kolesterol Kaç Olmalı?", "Kolesterol Nasıl Düşürülür?", "Tansiyon Kaç Olmalı?"],
    ["Ozon Tedavisi Kaç Seans Sürer?", "Ozon Tedavisi Kimlere Uygulanır?", "PRP Kaç Seans Sürer?"],
    ["SIBO'nun Belirtileri", "SIBO Diyeti", "Haşimoto\u2019nun Belirtileri"],
    ["Metforminin Yan Etkileri", "Metformin ve metforminin kullanımı", "Statinlerin Yan Etkileri"],
  ])("%s", (title, sameTopic, other) => {
    const all = [other, sameTopic].map((t, id) => ({ id: String(id), title: t }));
    expect(relatedArticles({ id: "x", title }, all)[0].title).toBe(sameTopic);
  });
});

it("BH-182 a click in a new tab opened from the ad landing page belongs to the ad", async () => {
  vi.resetModules();
  const { sent } = browser(
    "https://profdrmuharremkiskac.com/?gclid=SECRET&gad_campaignid=55",
  );
  (await import("@/lib/contact-beacon")).sendContactEvent("phone");
  expect(sent).toMatchObject([{ event: "phone", source: "ads", campaign: "55" }]);
  expect(JSON.stringify(sent)).not.toContain("SECRET");
  vi.unstubAllGlobals();
});
