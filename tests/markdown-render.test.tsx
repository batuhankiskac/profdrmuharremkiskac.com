// BH-200..BH-202: Markdown that was shown differently from what was written.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ArticlePreview } from "@/components/admin/ArticlePreview";
import ContentDetail from "@/components/ContentDetail";
import { toArticle } from "@/lib/normalize";
import { excerpt } from "@/lib/text";

const page = (markdown: string) =>
  renderToStaticMarkup(
    <ContentDetail backHref="/makaleler" backLabel="Geri" title="T" markdown={markdown} />,
  );
const preview = (content: string, id = "a1") =>
  renderToStaticMarkup(<ArticlePreview article={toArticle(id, { title: "T", content })} />);

describe.each([
  ["public page", page],
  ["admin preview", preview],
])("%s", (_name, render) => {
  it("BH-200 ranges written with ~ are not struck through", () => {
    const html = render("Günde 1~2 kez, 3~4 hafta. ~~eski~~");
    expect(html).toContain("Günde 1~2 kez, 3~4 hafta. <del>eski</del>");
  });

  it("BH-201 <br> is a line break and a comment is not shown", () => {
    const html = render("| a |\n|---|\n| x<br>y<br/>z |\n\n<!-- not -->\n\nsatır<br />sonu 5 <b> 3");
    expect(html).toMatch(/x<br\/>\n?y<br\/>\n?z/);
    expect(html).toMatch(/satır<br\/>\n?sonu/);
    expect(html).not.toContain("not --");
    expect(html).toContain("&lt;b&gt;");
  });

  it.each([
    ["<br>\nİkinci **satır**", "<strong>satır</strong>"],
    ["<br/>\n## Başlık", "Başlık</h2>"],
    ["<!-- not --> Metin **kalın**", "<strong>kalın</strong>"],
    ["<br>\n<br>", "<br/>"],
  ])("BH-211 text after a leading <br> or comment is still Markdown: %s", (markdown, expected) => {
    const html = render(markdown);
    expect(html).toContain(expected);
    expect(html).not.toMatch(/&lt;(br|!--)/);
  });

  it("BH-202 footnotes have Turkish labels", () => {
    const html = render("Metin[^1].\n\n[^1]: Not");
    expect(html).toContain("Dipnotlar");
    expect(html).not.toMatch(/Footnotes|Back to/);
  });
});

it("BH-202 footnotes of two previews on one page have different ids", () => {
  const ids = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  const first = ids(preview("Metin[^1].\n\n[^1]: Not", "a1"));
  const second = ids(preview("Metin[^1].\n\n[^1]: Not", "a2"));
  expect(first.length).toBeGreaterThan(1);
  expect(first.filter((id) => id !== "footnote-label" && second.includes(id))).toEqual([]);
});

it("BH-212 comments and footnotes stay out of excerpts and meta descriptions", () => {
  expect(excerpt("<!-- iç not -->\n# Başlık\n\nMetin[^1] gövde.\n\n[^1]: Kaynak")).toBe("Metin gövde.");
});
