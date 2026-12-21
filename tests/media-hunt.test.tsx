// BH-30..BH-34: media, links and citations.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import ArticlePreview from "@/components/admin/ArticlePreview";
import ContentDetail from "@/components/ContentDetail";
import { ALLOWED_IMAGE_HOSTS, citationParts, cleanCitation, sitePath } from "@/lib/markdown-media";
import { detailSchema } from "@/lib/schema";
import type { Article } from "@/types/content";
import { loadNextConfig } from "./load-next-config";

const article = (content: string): Article => ({
  id: "a", title: "T", summary: "S", content, citations: [],
  imageUrl: null, createdAt: null, updatedAt: null,
});

describe("BH-30 content security policy", () => {
  it("allows every host that Markdown images may use", async () => {
    const nextConfig = await loadNextConfig();
    const [{ headers }] = await nextConfig.headers!();
    const csp = headers.find((h) => h.key === "Content-Security-Policy")!.value;
    const imgSrc = csp.split("; ").find((d) => d.startsWith("img-src"))!.split(" ");
    for (const host of ALLOWED_IMAGE_HOSTS) expect(imgSrc).toContain(`https://${host}`);
  });
});

describe("BH-31 sitePath", () => {
  it("never returns a protocol-relative address", () => {
    expect(sitePath("https://profdrmuharremkiskac.com//example.com/a")).toBe("/example.com/a");
    expect(sitePath("https://profdrmuharremkiskac.com/hizmetler?x=1#y")).toBe("/hizmetler?x=1#y");
  });
});

describe("BH-32 admin preview", () => {
  it("shows the same phone and WhatsApp links as the public page", () => {
    const markdown = "[Ara](tel:+905322193364) [Yaz](whatsapp://send?phone=905322193364) [Kötü](javascript:alert(1))";
    for (const html of [
      renderToStaticMarkup(<ArticlePreview article={article(markdown)} />),
      renderToStaticMarkup(<ContentDetail backHref="/" backLabel="x" title="T" markdown={markdown} />),
    ]) {
      expect(html).toContain('href="tel:+905322193364">Ara');
      expect(html).toContain('href="whatsapp://send?phone=905322193364">Yaz');
      expect(html).not.toContain("javascript:");
    }
  });
});

describe("BH-33 citation links", () => {
  it.each(["<https://a.b/c>", "“https://a.b/c”", "**https://a.b/c**", "‘https://a.b/c’"])(
    "%s links only the address",
    (citation) => {
      expect(citationParts(cleanCitation(citation))).toContain("https://a.b/c");
    },
  );
});

it("BH-80 keeps a balanced <...> group inside an old DOI", () => {
  const doi = "https://doi.org/10.1002/(SICI)1097-0258(19980815/30)17:15/16<1661::AID-SIM968>3.0.CO;2-2";
  expect(citationParts(cleanCitation(`Wiley. ${doi}.`))).toEqual(["Wiley. ", doi, "."]);
});

describe("BH-34 JSON-LD citations", () => {
  it("are the plain text shown on the page", () => {
    const schema = detailSchema({
      kind: "article", path: "/x", title: "T", description: "", imageUrl: null,
      createdAt: null, updatedAt: null, citations: ["1. **WHO**. *Rapor*. https://a.b/c"],
    });
    expect(JSON.stringify(schema)).toContain('"citation":["WHO. Rapor. https://a.b/c"]');
  });
});

describe("BH-110 citations written as Markdown links", () => {
  it.each([
    ["[https://a.b/c](https://a.b/c)", ["https://a.b/c"]],
    ["1. [Diyabet Rehberi](https://a.b/c). 2024.", ["Diyabet Rehberi ", "https://a.b/c", ". 2024."]],
    ["WHO. [Rapor](https://a.b/x_(y)_z)", ["WHO. Rapor ", "https://a.b/x_(y)_z"]],
    ["[Diabetes [Internet]](https://a.b/c)", ["Diabetes [Internet] ", "https://a.b/c"]],
    ['[Rapor](https://a.b/c "Başlık")', ["Rapor ", "https://a.b/c"]],
    ["[Rapor](<https://a.b/c>)", ["Rapor ", "https://a.b/c"]],
    ["Smith J. Diabetes [Internet]. (https://a.b/c)", ["Smith J. Diabetes [Internet]. (", "https://a.b/c", ")"]],
  ])("%s", (citation, parts) => {
    expect(citationParts(cleanCitation(citation))).toEqual(parts);
  });
});
