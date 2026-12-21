// BH-11, BH-12: modification dates of scheduled articles.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getArticles: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content", () => ({
  getArticles: mocks.getArticles,
  getArticle: async (id: string) =>
    (await mocks.getArticles()).find((a: { id: string }) => a.id === id) ?? null,
  getServices: async () => [],
  getVideos: async () => [],
  resolveArticleParam: async (id: string) => ({ id, slug: id, redirectTo: null }),
  articlePath: (a: { slug: string }) => `/makaleler/${a.slug}`,
  servicePath: () => "/",
}));

import ArticleDetailPage, { generateMetadata } from "@/app/(site)/makaleler/[id]/page";
import sitemap from "@/app/sitemap";

// Approved on 1 December, published on 10 December.
const scheduled = {
  id: "a",
  slug: "a",
  title: "Başlık",
  summary: "Özet",
  content: "Metin",
  citations: [],
  imageUrl: null,
  createdAt: "2026-11-30T08:00:00.000Z",
  updatedAt: "2026-12-01T09:00:00.000Z",
  status: "scheduled",
  publishAt: "2026-12-10T07:00:00.000Z",
};
const props = { params: Promise.resolve({ id: "a" }) };
const html = async () => renderToStaticMarkup(await ArticleDetailPage(props));

beforeEach(() => mocks.getArticles.mockResolvedValue([scheduled]));

describe("BH-11 article approved before its publish date", () => {
  it("does not show an update date earlier than the publish date", async () => {
    expect(await html()).not.toContain("Son güncelleme");
  });

  it("dateModified is never before datePublished", async () => {
    const page = await html();
    expect(page).toContain(`"datePublished":"${scheduled.publishAt}"`);
    expect(page).toContain(`"dateModified":"${scheduled.publishAt}"`);
    expect(page).toContain('"lastReviewed":"2026-12-10"');
  });

  it("Open Graph modifiedTime and sitemap lastmod use the publish date", async () => {
    const meta = await generateMetadata(props);
    expect(meta.openGraph).toMatchObject({ modifiedTime: scheduled.publishAt });
    const entry = (await sitemap()).find((e) => e.url.endsWith("/makaleler/a"));
    expect(entry?.lastModified).toBe(scheduled.publishAt);
  });

  it("a real edit after publishing is still reported", async () => {
    const updatedAt = "2026-12-15T09:00:00.000Z";
    mocks.getArticles.mockResolvedValue([{ ...scheduled, updatedAt }]);
    const page = await html();
    expect(page).toContain("Son güncelleme");
    expect(page).toContain(`"dateModified":"${updatedAt}"`);
  });
});

describe("BH-12 day comparisons use Europe/Istanbul", () => {
  it("same Istanbul day across the UTC midnight is not an update", async () => {
    mocks.getArticles.mockResolvedValue([
      { ...scheduled, publishAt: null, createdAt: "2026-12-09T21:30:00.000Z", updatedAt: "2026-12-10T08:00:00.000Z" },
    ]);
    expect(await html()).not.toContain("Son güncelleme");
  });

  it("lastReviewed is the Istanbul calendar day", async () => {
    mocks.getArticles.mockResolvedValue([
      { ...scheduled, publishAt: null, createdAt: "2026-12-01T08:00:00.000Z", updatedAt: "2026-12-09T21:30:00.000Z" },
    ]);
    expect(await html()).toContain('"lastReviewed":"2026-12-10"');
  });
});
