// BH-50..BH-52: topic matching for the check-up and mezotherapy services.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sisterSiteFor } from "@/data/sister-sites";
import { serviceForTopic } from "@/lib/service-match";
import { isValidSlug, slugify } from "@/lib/slug";
import { isValidDocumentId } from "@/lib/validation";

type Seed = { docs: { id: string; fields: { title: string; slug: string; description: string } }[] };
const seeds = ["services-2026-12.json", "services-2026-12-14.json", "services-2026-12-17.json"].flatMap(
  (file) =>
    (JSON.parse(readFileSync(new URL(`../scripts/seed/${file}`, import.meta.url), "utf8")) as Seed).docs,
);
const LIVE = [
  "sac-dokulmesi-tedavisi-butuncul-yaklasim",
  "saglikli-kilo-verme-ve-obesite-tedavisi",
  "prp-ve-cgf-trombositten-zengin-plazma-ve-konsantre-buyume-faktoru",
  "ozon-tedavisi-ozonterapi",
  "tiroid-hastaliklari-tani-takip-ve-tedavisi",
  "dahili-hastaliklarin-ic-hastaliklari-tani-ve-tedavisi",
];
const refs = (slugs: string[]) => slugs.map((slug) => ({ id: slug, slug, title: slug }));
// This service was removed from the site; its rules stay for the day it returns.
const REMOVED = "lokal-lipoliz-bolgesel-yag-eritme-mezoterapisi";
// Newest first, as on the site.
const current = refs([...seeds.map((d) => d.fields.slug).reverse(), ...LIVE]);
const services = [...current, ...refs([REMOVED])];
const match = (title: string, list = services) => serviceForTopic({ title }, list)?.slug;

describe("BH-50 every seeded service matches its own topic", () => {
  it.each(seeds.map((d) => [d.fields.title, d.fields.slug]))("%s", (title, slug) => {
    expect(match(title)).toBe(slug);
  });

  it.each([
    ["Mezoterapi Nedir, Kimlere Uygulanır?", "mezoterapi"],
    ["Saç Mezoterapisi Kaç Seans Sürer?", "sac-mezoterapisi-sac-dokulmesi-tedavisi"],
    ["Cilt Mezoterapisi ve Somon DNA", "cilt-mezoterapisi"],
    ["Gıdı Eritme İğnesi Kalıcı mı?", "gidi-eritme-cene-alti-yag-enjeksiyonu"],
    ["Lokal Lipoliz ile Bölgesel Yağ Eritme", "lokal-lipoliz-bolgesel-yag-eritme-mezoterapisi"],
    ["Check-Up Kaç Yılda Bir Yapılmalı?", "check-up-kisiye-ozel-saglik-taramasi"],
    ["Saç Dökülmesi Neden Olur?", "sac-dokulmesi-tedavisi-butuncul-yaklasim"],
  ])("article \"%s\"", (title, slug) => {
    expect(match(title)).toBe(slug);
  });

  it("falls back as before while the new services do not exist", () => {
    const old = refs(LIVE);
    expect(match("Saç Mezoterapisi Kaç Seans Sürer?", old)).toBe(LIVE[0]);
    expect(match("Mezoterapi Nedir?", old)).toBe(LIVE.at(-1));
  });
});

describe("BH-51 patterns do not match inside unrelated words", () => {
  it.each(["Aromaterapi Faydalı mı?", "Hanemizde Hijyen"])("%s", (title) => {
    expect(match(title)).toBe(LIVE.at(-1));
  });
});

describe("BH-83 similar words of another topic", () => {
  const all = refs([...services.map((s) => s.slug), "sibo-ince-bagirsakta", "noralterapi", "iv-intravenoz-damar-ici"]);
  it.each([
    ["Huzursuz Bağırsak Sendromu Nedir?", /^irritabl/],
    ["Ülseratif Kolit Nedir?", /^dahili/],
    ["Trombosit Düşüklüğü Nedenleri", /^dahili/],
    ["Ferritin Düşüklüğü ve Serum Demiri", /^kansizlik/],
    ["Hamilelikte Nöral Tüp Defekti ve Folik Asit", /^kansizlik/],
    ["Mide Ülseri", /^reflu/],
    ["Trombositten Zengin Plazma", /^prp/],
    ["Vitamin Serumu", /^iv/],
    ["Nöral Terapi", /^noral/],
  ])("%s", (title, slug) => {
    expect(match(title, all)).toMatch(slug);
  });
});

describe("BH-52 sister site by title", () => {
  it.each(["SIBO Nedir?", "SİBO Nedir?", "Sibo testi", "Şişkinlik Neden Olur?", "İNCE BAĞIRSAK"])(
    "%s suggests SIBO Klinik",
    (title) => {
      expect(sisterSiteFor(title)?.href).toBe("https://siboklinik.com");
    },
  );
});

describe("removed lokal lipoliz service", () => {
  it.each(["Bölgesel Yağ Mezoterapisi", "Bölgesel Yağ Azaltmada Mezoterapi"])("%s", (title) => {
    expect(match(title, current)).toBe("mezoterapi");
  });

  it("is not linked or seeded again", () => {
    expect(JSON.stringify(seeds)).not.toContain(REMOVED);
  });
});

describe("seed files", () => {
  it("have valid unique ids and slugs derived from the title", () => {
    for (const { id, fields } of seeds) {
      expect(isValidDocumentId(id)).toBe(true);
      expect(isValidSlug(fields.slug)).toBe(true);
      expect(fields.slug).toBe(slugify(fields.title));
      expect(fields.description.length).toBeLessThanOrEqual(20_000);
    }
    const slugs = [...seeds.map((d) => d.fields.slug), ...LIVE];
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("BH-90 a treatment word does not take over an article on a disease", () => {
  const all = refs([
    ...services.map((s) => s.slug),
    "tip-2-diyabet", "iv-intravenoz-damar-ici",
  ]);
  it.each([
    ["Karaciğer Yağlanması ve Bölgesel Yağlanma", /^karaciger/],
    ["Karaciğerde Bölgesel Yağlanma Nedir?", /^karaciger/],
    ["Bölgesel Yağlanma ve İnsülin Direnci", /^insulin/],
    ["Menopozda Bölgesel Yağlanma ve Kilo Artışı", /^saglikli-kilo/],
    ["İnsülin Lipolizi Nasıl Engeller?", /^dahili/],
    ["Lipoliz ve Ketozis: Tip 2 Diyabet", /^tip-2/],
    ["Bölgesel Yağlardan Nasıl Kurtulunur?", /^lokal/],
    ["Bölgesel Yağ Enjeksiyonu Kilo Verdirir mi?", /^lokal/],
    ["Lipoliz İğnesi Kilo Verdirir mi?", /^lokal/],
    ["Saç Dökülmesinde Mezoterapi", /^sac-mezo/],
    ["Saç Dökülmesi İçin Mezoterapi Etkili mi?", /^sac-mezo/],
    ["Mezoterapi ile Saç Dökülmesi Tedavisi", /^sac-mezo/],
    ["Ciltte Mezoterapi", /^cilt/],
    ["Cilt Gençleştirmede Mezoterapi", /^cilt/],
    ["Serum Demiri Düşüklüğü", /^kansizlik/],
    ["Serum Demir Bağlama Kapasitesi", /^kansizlik/],
    ["Serum B12 Düzeyi Neden Düşer?", /^kansizlik/],
    ["Serum Kolesterol Düzeyi", /^kolesterol/],
    ["Serum Ürik Asit Yüksekliği", /^romatolojik/],
    ["Serum Demir Tedavisi Kimlere Uygulanır?", /^iv/],
    ["Vitamin Serumu Düşük Enerjiye İyi Gelir mi?", /^iv/],
    ["B12 Düşüklüğünde Serum Tedavisi", /^iv/],
  ])("%s", (title, slug) => {
    expect(match(title, all)).toMatch(slug);
  });
});

describe("BH-181 treatment articles keep their treatment page", () => {
  const all = refs([...services.map((s) => s.slug), "iv-intravenoz-damar-ici", "kansizlik"]);
  it.each([
    ["Serum Tedavisi Vitamin Düşüklüğünde İşe Yarar mı?", /^iv/],
    ["Serum Tedavisi Enerji Seviyesini Artırır mı?", /^iv/],
    ["Serum ile Enerji Düzeyi Artar mı?", /^iv/],
    ["Yorgunluk İçin Serum Tedavisi: B12 Düşüklüğü", /^iv/],
    ["Serum B12 Düzeyi Kaç Olmalı?", /^kansizlik/],
    ["Lipolizin Yan Etkileri", /^lokal/],
    ["Mezolipoliz Nedir?", /^lokal/],
    ["Lipoliz Kilo Verdirir mi?", /^lokal/],
    ["Bölgesel Yağlanma İçin Mezoterapi", /^lokal/],
    ["Bölgesel Yağ Mezoterapisi", /^lokal/],
  ])("%s", (title, slug) => {
    expect(match(title, all)).toMatch(slug);
  });

  it("does not read two keywords as one phrase", () => {
    const topic = {
      title: "Mezoterapi Nedir?",
      keywords: ["mezoterapi", "saç dökülmesi", "mezoterapi tedavisi"],
    };
    expect(serviceForTopic(topic, all)?.slug).toBe("mezoterapi");
  });
});

describe("BH-213 inflected hair words, blood values and eye pressure", () => {
  const all = refs([
    ...services.map((s) => s.slug),
    "iv-intravenoz-damar-ici", "tip-2-diyabet", "kolesterol", "hipertansiyon",
  ]);
  it.each([
    ["Saçlarım Neden Dökülüyor?", /^sac-dok/],
    ["Saçınız Neden Dökülür?", /^sac-dok/],
    ["Saçkıran Nedir?", /^sac-dok/],
    ["Saçlara Mezoterapi", /^sac-mezo/],
    ["Saçta Mezoterapi", /^sac-mezo/],
    ["Serum Kreatinin Nedir?", /^dahili/],
    ["Serum Elektrolitleri Nelerdir?", /^dahili/],
    ["Serum Lipid Profili", /^kolesterol/],
    ["Serum Glukoz ve HbA1c", /^tip-2/],
    ["Göz Tansiyonu Nedir?", /^dahili/],
    ["Tansiyon Kaç Olmalı?", /^hipertansiyon/],
  ])("%s", (title, slug) => {
    expect(match(title, all)).toMatch(slug);
  });
});
