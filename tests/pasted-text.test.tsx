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
