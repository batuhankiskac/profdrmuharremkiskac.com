import { describe, expect, it } from "vitest";
import { articlesForService, serviceForTopic } from "@/lib/service-match";

const SLUGS = [
  "ozon-tedavisi-ozonterapi",
  "tiroid-hastaliklari-tani-takip-ve-tedavisi",
  "saglikli-kilo-verme-ve-obesite-tedavisi",
  "tip-2-diyabet-tani-takip-ve-tedavisi",
  "tip-1-diyabet-takip-ve-tedavisi-insulin-pompasi-cgm-sensorler",
  "sac-dokulmesi-tedavisi-butuncul-yaklasim",
  "prp-ve-cgf-trombositten-zengin-plazma-ve-konsantre-buyume-faktoru",
  "fonksiyonel-tip",
  "kinezyoloji-uygulamali-kinezyoloji",
  "iv-intravenoz-damar-ici-tedaviler-ve-medikal-destek",
  "kupa-tedavisi-hacamat-bilimsel-ve-guvenli-uygulama",
  "biorezonans",
  "sibo-ince-bagirsakta-asiri-bakteri-cogalmasi-tani-ve-yonetimi-sibo-testi",
  "noralterapi",
  "dahili-hastaliklarin-ic-hastaliklari-tani-ve-tedavisi",
];
const services = SLUGS.map((slug) => ({ id: slug, slug, title: slug }));
const match = (title: string, keywords?: string[]) =>
  serviceForTopic({ title, keywords }, services)?.slug;

describe("makale → hizmet eşleştirmesi", () => {
  it("yöntem, hastalıktan önce gelir", () => {
    expect(match("Diyabette Ozon Tedavisi Nasıl Uygulanır?")).toMatch(/^ozon/);
    expect(match("Hacamat Bel Ağrısına İyi Gelir mi?")).toMatch(/^kupa/);
  });

  it("hastalık başlıklarını doğru hizmete bağlar", () => {
    expect(match("İnsülin Direnci Nedir?")).toMatch(/^tip-2-diyabet/);
    expect(match("Tip 1 Diyabette CGM Sensörleri")).toMatch(/^tip-1-diyabet/);
    expect(match("Haşimoto Tiroiditi Belirtileri")).toMatch(/^tiroid/);
    expect(match("SIBO Nefes Testi Nasıl Yapılır?")).toMatch(/^sibo/);
    expect(match("Şişkinliği Artıran Besinler")).toMatch(/^sibo/);
    expect(match("Glutatyon Serumu Ne İşe Yarar?")).toMatch(/^iv-/);
  });

  it("eşleşme yoksa dahiliyeye düşer, anahtar kelimeler de sayılır", () => {
    expect(match("Yüksek Tansiyon Nasıl Kontrol Edilir?")).toMatch(/^dahili/);
    expect(match("Sabah Yorgunluğu", ["kan şekeri"])).toMatch(/^tip-2-diyabet/);
  });

  it("hizmet sayfası yalnız kendi konusundaki makaleleri listeler", () => {
    const articles = [
      { id: "a", title: "Ozon Tedavisi Kimlere Uygulanır?" },
      { id: "b", title: "Prediyabet Nedir?" },
      { id: "c", title: "Majör Ozon Seansı" },
    ];
    const ozon = services[0];
    expect(articlesForService(ozon, articles, services).map((a) => a.id)).toEqual(["a", "c"]);
  });

  it("hizmet listesi boşsa null döner", () => {
    expect(serviceForTopic({ title: "Ozon" }, [])).toBeNull();
  });
});
