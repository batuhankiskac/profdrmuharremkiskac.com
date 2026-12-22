// BH-231..BH-236: text pasted from Word, WhatsApp or a chat, and its numbers.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ArticleFields from "@/components/admin/ArticleFields";
import ServiceFields from "@/components/admin/ServiceFields";
import VideoFields from "@/components/admin/VideoFields";
import ContentDetail from "@/components/ContentDetail";
import { articleCollection, videoCollection } from "@/lib/content-collections";
import { slugify } from "@/lib/slug";
import { excerpt } from "@/lib/text";

const render = (markdown: string) =>
  renderToStaticMarkup(
    <ContentDetail backHref="/makaleler" backLabel="Geri" title="T" markdown={markdown} />,
  );
function save(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries({ title: "T", summary: "Ö", content: "x", ...fields })) {
    data.set(key, value);
  }
  return articleCollection.readFields(data);
}

describe("BH-231 a sentence that starts with an ordinal", () => {
  it.each(["2. trimesterde şeker yüklemesi yapılır.", "1. derece akrabalarda risk artar."])(
    "%s",
    (sentence) => {
      expect(render(`Giriş.\n\n${sentence}\n\nSon.`)).toContain(`<p>${sentence}</p>`);
      expect(excerpt(sentence)).toBe(sentence);
    },
  );

  it("real lists stay lists, also with text between the steps", () => {
    const steps = "1. Ölçün\n\nAra metin.\n\n2. Kaydedin";
    expect(render(steps)).toContain('<ol start="2">');
    expect(excerpt("1. Ölçün\n2. Kaydedin")).toBe("Ölçün Kaydedin");
  });
});

describe("BH-232 invisible characters", () => {
  it("are removed from the title, links and headings", () => {
    const fields = save({
      title: "Diya\u00adbet ve Kalp\ufeff",
      content: "##\u00a0Başlık\n\n\u200b## İkinci\n\nhttps://example.com/a\u200b son 👩\u200d⚕️",
      citations: "https://example.com/b\u200b\n\u200b",
    });
    expect(slugify(fields.title)).toBe("diyabet-ve-kalp");
    expect(fields.content).toBe("## Başlık\n\n## İkinci\n\nhttps://example.com/a son 👩\u200d⚕️");
    expect(fields.citations).toEqual(["https://example.com/b"]);
  });

  it("do not make a YouTube address invalid", () => {
    const data = new FormData();
    data.set("title", "T");
    data.set("url", "https://youtu.be/aaaaaaaaaaa\u200b");
    expect(videoCollection.readFields(data)).toMatchObject({ youtubeId: "aaaaaaaaaaa" });
  });
});

it("BH-233 the browser does not cut pasted text before the length check", () => {
  for (const fields of [<ArticleFields key="a" />, <ServiceFields key="s" />, <VideoFields key="v" />]) {
    expect(renderToStaticMarkup(fields)).not.toMatch(/maxlength/i);
  }
  expect(() => save({ summary: "a".repeat(601) })).toThrow("en fazla 600");
});

it("BH-234 pasted bullets become a list and an indented paragraph stays text", () => {
  const { content } = save({ content: "Öneriler:\n•\tSu için\n•\tYürüyün\n\nSonra:\n\n\tGirintili paragraf" });
  const html = render(content);
  expect(html).toMatch(/<ul>\s*<li>Su için<\/li>\s*<li>Yürüyün<\/li>\s*<\/ul>/);
  expect(html).toContain("<p>Girintili paragraf</p>");
});

// Text as a visitor reads it: list numbers come from CSS, so they are added here.
function visible(markdown: string): string {
  return render(markdown)
    .replace(/[\s\S]*?<div class="[^"]*prose[^"]*">/, "")
    .replace(/<\/div>[\s\S]*/, "")
    .replace(/<ol(?: start="(\d+)")?>([\s\S]*?)<\/ol>/g, (_, start, items: string) => {
      let number = Number(start ?? 1);
      return items.replace(/<li>/g, () => `<li>${number++}. `);
    })
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("BH-250 numbers are shown as written", () => {
  it.each([
    "7. günde kontrole gelin.\n\n10. günde dikişler alınır.\n\n14. günde spora dönülür.",
    "1. gün ilk doz\n3. gün ikinci doz\n7. gün üçüncü doz",
    "2023. yılında başladı.\n\n1. A\n2. B",
    "1. A\n2. B\n\n1. derece akrabalarda risk artar.",
    "1. Aç gelin\n2. Su için\n3. İlaçları getirin\n\nGebelikte:\n\n2. trimesterde yapılır.",
    "1. Ölçün\n\nAra metin.\n\n2. Kaydedin\n\nAra metin.\n\n3. Gösterin",
    "- Madde\n  2. trimesterde artırın",
  ])("%j", (markdown) => {
    expect(visible(markdown)).toBe(markdown.replace(/^\s*- /gm, "").replace(/\s+/g, " "));
  });

  it("a sentence is not a step of a list elsewhere in the text", () => {
    const text = "1. Aç gelin\n2. Su için\n3. Uyuyun\n\n## Gebelikte\n\n2. trimesterde yapılır.";
    expect(render(text)).toContain("<p>2. trimesterde yapılır.</p>");
    expect(excerpt(text)).toBe("Aç gelin Su için Uyuyun Gebelikte 2. trimesterde yapılır.");
    expect(excerpt("- Süt için\n\n2. trimesterde artırın")).toBe("Süt için 2. trimesterde artırın");
  });

  it("lists numbered 1. 1. 1. still count", () => {
    expect(visible("1. A\n1. B\n1. C")).toBe("1. A 2. B 3. C");
  });
});

it("BH-251 direction marks and leading no-break spaces are cleaned too", () => {
  const { content } = save({
    content: "https://a.b/c\u200e son\n\n[Arayın](tel:\u202a+90532\u202c)\n\n\u00a0\u00a0- bir\n\u00a0\u00a0- iki",
  });
  const html = render(content);
  expect(html).toContain('href="https://a.b/c"');
  expect(html).toContain('href="tel:+90532"');
  expect(html).toMatch(/<li>bir<\/li>\s*<li>iki<\/li>/);
});

it("BH-251 the length limit holds after pasted bullets were converted", () => {
  expect(() => save({ content: "•x\n".repeat(33_000) })).toThrow("en fazla");
});

it("BH-252 a block after <br> keeps its footnotes and reference links", () => {
  const html = render("<br>\nMetin[^1] ve [kaynak][k].\n\n[^1]: Dipnot metni\n\n[k]: https://a.b/c");
  expect(html).toContain("Dipnot metni");
  expect(html).toContain('href="https://a.b/c"');
  expect(html).not.toContain("[^1]");
});

describe("BH-271 numbered lists stay lists", () => {
  it.each([
    ["1. Muayene\n2. Tetkikler\n   1. Kan\n   2. İdrar\n   3. Gaita\n3. Tedavi", "Muayene Tetkikler Kan İdrar Gaita Tedavi"],
    ["1. Muayene\n2. Tetkikler\n   1. Kan sayımı\n3. Tedavi\n4. Takip", "Muayene Tetkikler Kan sayımı Tedavi Takip"],
    ["1. Muayene\n\n   Ayrıntı.\n\n2. eGFR ölçümü\n\n   Ayrıntı.\n\n3. β-hCG", "Muayene Ayrıntı. eGFR ölçümü Ayrıntı. β-hCG"],
    ["1. Muayene\n2. Tetkik\n\n### Kan\n\n3. Ultrason", "Muayene Tetkik Kan Ultrason"],
  ])("%j", (markdown, expected) => {
    expect(excerpt(markdown)).toBe(expected);
  });

  it.each([
    ["1. Muayene\n\nx\n\n2. eGFR ölçümü\n\ny\n\n3. Takip", '<ol start="2">'],
    ["1. Muayene\n2. Tetkik\n\n### Kan\n\n3. Ultrason", '<ol start="3">'],
  ])("page: %j", (markdown, expected) => {
    expect(render(markdown)).toContain(expected);
  });
});
