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
// Added by scripts/seed/services-2026-12.json.
const NEW_SLUGS = [
  "hipertansiyon-yuksek-tansiyon-tani-takip-ve-tedavisi",
  "insulin-direnci-ve-prediyabet-tani-takip-ve-tedavisi",
  "kolesterol-yuksekligi-dislipidemi-tani-takip-ve-tedavisi",
  "karaciger-yaglanmasi-masld-tani-takip-ve-tedavisi",
  "irritabl-bagirsak-sendromu-ibs-ve-sindirim-sistemi-sikayetleri",
  "reflu-gastrit-ve-helicobacter-pylori-tani-ve-tedavisi",
  "kansizlik-anemi-ve-vitamin-eksiklikleri-demir-b12-d-vitamini",
  "romatolojik-ve-otoimmun-hastaliklarda-dahiliye-takibi",
];
const toRefs = (slugs: string[]) => slugs.map((slug) => ({ id: slug, slug, title: slug }));
// Before the seed runs only the original services exist.
const oldServices = toRefs(SLUGS);
const services = toRefs([...SLUGS, ...NEW_SLUGS]);
const match = (title: string, keywords?: string[]) =>
  serviceForTopic({ title, keywords }, services)?.slug;

describe("makale → hizmet eşleştirmesi", () => {
  it("yöntem, hastalıktan önce gelir", () => {
    expect(match("Diyabette Ozon Tedavisi Nasıl Uygulanır?")).toMatch(/^ozon/);
    expect(match("Hacamat Bel Ağrısına İyi Gelir mi?")).toMatch(/^kupa/);
  });

  it("hastalık başlıklarını doğru hizmete bağlar", () => {
    expect(match("İnsülin Direnci Nedir?")).toMatch(/^insulin-direnci/);
    expect(match("Diyabette Kan Şekeri Neden Yükselir?")).toMatch(/^tip-2-diyabet/);
    expect(match("Tip 1 Diyabette CGM Sensörleri")).toMatch(/^tip-1-diyabet/);
    expect(match("Haşimoto Tiroiditi Belirtileri")).toMatch(/^tiroid/);
    expect(match("SIBO Nefes Testi Nasıl Yapılır?")).toMatch(/^sibo/);
    expect(match("Şişkinliği Artıran Besinler")).toMatch(/^sibo/);
    expect(match("Glutatyon Serumu Ne İşe Yarar?")).toMatch(/^iv-/);
  });

  it("yeni dahiliye hizmetlerine bağlar", () => {
    expect(match("Yüksek Tansiyon Nasıl Kontrol Edilir?")).toMatch(/^hipertansiyon/);
    expect(match("Prediyabet Nedir?")).toMatch(/^insulin-direnci/);
    expect(match("Trigliserit Yüksekliği Nedenleri")).toMatch(/^kolesterol/);
    expect(match("Lipoprotein(a) Nedir?")).toMatch(/^kolesterol/);
    expect(match("Karaciğer Yağlanması Geri Döner mi?")).toMatch(/^karaciger-yaglanmasi/);
    expect(match("MASLD ve Kilo Kaybı")).toMatch(/^karaciger-yaglanmasi/);
    expect(match("İrritabl Bağırsak Sendromunda Beslenme")).toMatch(/^irritabl-bagirsak/);
    expect(match("SIBO ve IBS Farkı")).toMatch(/^sibo/);
    expect(match("Şişkinliği Artıran Besinler")).toMatch(/^sibo/);
    expect(match("Reflü ve Mide Yanması")).toMatch(/^reflu-gastrit/);
    expect(match("Helicobacter Pylori Testi Nasıl Yapılır?")).toMatch(/^reflu-gastrit/);
    expect(match("Ferritin Düşüklüğü Neden Olur?")).toMatch(/^kansizlik/);
    expect(match("B12 Vitamini Eksikliği Belirtileri")).toMatch(/^kansizlik/);
    expect(match("Ürik Asit Yüksekliği Ne Anlama Gelir?")).toMatch(/^romatolojik/);
    expect(match("Gut Hastalığında Beslenme")).toMatch(/^romatolojik/);
    expect(match("Haşimoto ve Otoimmün Hastalıklar")).toMatch(/^tiroid/);
    expect(match("Diyabet ve Tansiyon Takibi")).toMatch(/^tip-2-diyabet/);
  });

  it("yeni hizmet henüz yoksa eski eşleşme korunur", () => {
    const old = (title: string) => serviceForTopic({ title }, oldServices)?.slug;
    expect(old("İnsülin Direnci Nedir?")).toMatch(/^tip-2-diyabet/);
    expect(old("İrritabl Bağırsak Sendromu")).toMatch(/^sibo/);
    expect(old("Yüksek Tansiyon Nasıl Kontrol Edilir?")).toMatch(/^dahili/);
    expect(old("Reflü ve Mide Yanması")).toMatch(/^dahili/);
  });

  it("eşleşme yoksa dahiliyeye düşer, anahtar kelimeler de sayılır", () => {
    expect(match("Osteoporoz Riski ve Kemik Yoğunluğu")).toMatch(/^dahili/);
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

it("BH-280 a newer service with a similar address does not take over the articles", () => {
  const list = toRefs(["ozon-tedavisi-ozonterapi-2", "ozon-sauna", ...SLUGS]);
  expect(serviceForTopic({ title: "Ozon Tedavisi Nedir?" }, list)?.slug).toBe(
    "ozon-tedavisi-ozonterapi",
  );
});
