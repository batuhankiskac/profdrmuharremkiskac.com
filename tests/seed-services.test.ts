import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { serviceForTopic } from "@/lib/service-match";
import { isValidSlug, slugify } from "@/lib/slug";
import { isValidDocumentId } from "@/lib/validation";

type SeedDoc = {
  id: string;
  fields: {
    title: string;
    description: string;
    slug: string;
    imageUrl: null;
    imagePath: null;
  };
};
const seed = JSON.parse(
  readFileSync(new URL("../scripts/seed/services-2026-12.json", import.meta.url), "utf8"),
) as { collection: string; serverTimestampFields: string[]; docs: SeedDoc[] };

// Live services at the time of writing; new docs must not collide with them.
const EXISTING_SLUGS = [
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

describe("hizmet seed dosyası", () => {
  it("admin createService ile aynı alanları yazar", () => {
    expect(seed.collection).toBe("services");
    expect(seed.serverTimestampFields).toEqual(["createdAt", "updatedAt"]);
    expect(seed.docs).toHaveLength(8);
    for (const doc of seed.docs) {
      expect(Object.keys(doc.fields).sort()).toEqual(
        ["description", "imagePath", "imageUrl", "slug", "title"],
      );
      expect(doc.fields.imageUrl).toBeNull();
      expect(doc.fields.imagePath).toBeNull();
      expect(isValidDocumentId(doc.id)).toBe(true);
      // Admin form limits (content-collections.ts serviceFields).
      expect(doc.fields.title.length).toBeLessThanOrEqual(160);
      expect(doc.fields.description.length).toBeLessThanOrEqual(20_000);
      // Stored titles are uppercase like the existing services.
      expect(doc.fields.title).toBe(doc.fields.title.toLocaleUpperCase("tr-TR"));
    }
  });

  it("slug, saveContent'in başlıktan ürettiği değerdir ve çakışmaz", () => {
    const slugs = seed.docs.map((doc) => doc.fields.slug);
    for (const doc of seed.docs) {
      expect(doc.fields.slug).toBe(slugify(doc.fields.title));
      expect(isValidSlug(doc.fields.slug)).toBe(true);
    }
    expect(new Set(slugs).size).toBe(slugs.length);
    expect(new Set(seed.docs.map((doc) => doc.id)).size).toBe(seed.docs.length);
    for (const slug of slugs) expect(EXISTING_SLUGS).not.toContain(slug);
  });

  it("her hizmet kendi başlığıyla eşleşir", () => {
    const services = [...EXISTING_SLUGS, ...seed.docs.map((doc) => doc.fields.slug)].map(
      (slug) => ({ id: slug, slug, title: slug }),
    );
    for (const doc of seed.docs) {
      expect(serviceForTopic({ title: doc.fields.title }, services)?.slug).toBe(doc.fields.slug);
    }
  });

  it("her [n] atfının PubMed kaynağı vardır", () => {
    for (const doc of seed.docs) {
      const [body, refs] = doc.fields.description.split("## Kaynaklar");
      expect(refs, doc.id).toBeDefined();
      const listed = [...refs.matchAll(/^(\d+)\. .+ https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/gm)].map(
        (m) => Number(m[1]),
      );
      const cited = new Set(
        [...body.matchAll(/\[([\d, ]+)\]/g)].flatMap((m) => m[1].split(",").map(Number)),
      );
      expect(listed.length, doc.id).toBeGreaterThanOrEqual(4);
      expect([...cited].sort((a, b) => a - b), doc.id).toEqual(listed);
      // Meta description (excerpt) comes from the first paragraph: no heading first.
      expect(body.trimStart().startsWith("#")).toBe(false);
    }
  });
});
