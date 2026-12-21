// BH-20..BH-24: admin reads and writes against an in-memory Firestore fake.
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Doc = Record<string, unknown>;
const h = vi.hoisted(() => ({ db: vi.fn(), storage: vi.fn(), init: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
// The data cache keeps serving the first value, like another worker would.
vi.mock("next/cache", () => ({
  updateTag: vi.fn(),
  unstable_cache: (fn: () => Promise<unknown>) => {
    let hit: Promise<unknown> | undefined;
    return () => (hit ??= fn());
  },
}));
vi.mock("firebase-admin/firestore", () => ({
  FieldValue: { serverTimestamp: () => "TS" },
}));
vi.mock("@/lib/auth", () => ({ requireAdmin: async () => ({}) }));
vi.mock("@/lib/firebase-admin", () => ({
  getAdminDb: h.db,
  getAdminStorage: h.storage,
}));

import { deleteContent, saveContent } from "@/lib/content-admin";
import { articleCollection, serviceCollection } from "@/lib/content-collections";
import { getServices, getVideos } from "@/lib/content";
import { assignSlugs } from "@/lib/slug";
import { toArticleSummary } from "@/lib/normalize";
import { isPublic } from "@/lib/article-status";
import { deleteImage } from "@/lib/uploads";
import ServicesAdminPage from "@/app/admin/hizmetler/page";
import EditArticlePage from "@/app/admin/makaleler/duzenle/[id]/page";
import EditServicePage from "@/app/admin/hizmetler/duzenle/[id]/page";
import VideosAdminPage from "@/app/admin/videolar/page";

let store: Map<string, Doc>;

function fakeDb() {
  const snapshot = (path: string) => {
    const data = store.get(path);
    return { id: path.split("/")[1], exists: !!data, ref: { path }, data: () => data };
  };
  const list = (name: string) => ({
    docs: [...store.keys()].filter((p) => p.startsWith(`${name}/`)).map(snapshot),
  });
  const collection = (name: string) => ({
    path: name,
    doc: (id = "new") => ({
      path: `${name}/${id}`,
      get: async () => snapshot(`${name}/${id}`),
      set: async (data: Doc) => void store.set(`${name}/${id}`, data),
    }),
    select: () => ({ query: name, get: async () => list(name) }),
    get: async () => list(name),
  });
  return {
    collection,
    runTransaction: async (work: (tx: unknown) => unknown) =>
      work({
        get: async (target: { path?: string; query?: string }) =>
          target.query ? list(target.query) : snapshot(target.path!),
        update: (ref: { path: string }, data: Doc) =>
          void store.set(ref.path, { ...store.get(ref.path), ...data }),
        delete: (ref: { path: string }) => void store.delete(ref.path),
      }),
  };
}

function form(fields: Record<string, string | undefined>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) if (value !== undefined) data.set(key, value);
  return data;
}

const day = (n: number) => new Date(Date.UTC(2026, 0, n));
const slugs = (collection: string) => {
  const items = [...store]
    .filter(([p]) => p.startsWith(`${collection}/`))
    .map(([p, d]) => toArticleSummary(p.split("/")[1], d))
    .filter((a) => isPublic(a, new Date()));
  return Object.fromEntries(assignSlugs(items));
};

beforeEach(() => {
  store = new Map();
  h.db.mockReturnValue(fakeDb());
  h.storage.mockReturnValue(null);
});

describe("BH-20 admin pages read current data, not the public cache", () => {
  it("lists and edits the stored service after an outside change", async () => {
    store.set("services/s1", { title: "Hizmet", description: "ESKİ metin", createdAt: day(1) });
    store.set("videos/v1", { title: "Eski video", youtubeId: "aaaaaaaaaaa", createdAt: day(1) });
    await getServices();
    await getVideos();
    store.set("services/s1", { title: "Hizmet", description: "YENİ metin", createdAt: day(1) });
    store.set("videos/v1", { title: "Yeni video", youtubeId: "aaaaaaaaaaa", createdAt: day(1) });

    const edit = await EditServicePage({ params: Promise.resolve({ id: "s1" }) });
    expect(renderToStaticMarkup(edit)).toContain("YENİ metin");
    expect(renderToStaticMarkup(await ServicesAdminPage())).toContain("YENİ metin");
    expect(renderToStaticMarkup(await VideosAdminPage())).toContain("Yeni video");
  });

  it("an unknown or malformed service id is a 404", async () => {
    for (const id of ["yok", "../x"]) {
      await expect(EditServicePage({ params: Promise.resolve({ id }) })).rejects.toThrow("NOT_FOUND");
    }
  });
});

describe("BH-21 deleting a document keeps the URLs of the others", () => {
  it.each([
    ["articles", articleCollection],
    ["services", serviceCollection],
  ] as const)("%s with the same title", async (name, config) => {
    store.set(`${name}/a`, { title: "Aynı Başlık", createdAt: day(1) });
    store.set(`${name}/b`, { title: "Aynı Başlık", slug: "ayni-baslik", createdAt: day(2) });
    store.set(`${name}/c`, { title: "Aynı Başlık", createdAt: day(3) });
    store.set(`${name}/other`, { title: "Başka", createdAt: day(4) });
    const before = slugs(name);
    expect(before).toMatchObject({ a: "ayni-baslik", b: "ayni-baslik-2", c: "ayni-baslik-3" });

    expect(await deleteContent(config, "a")).toEqual({});

    delete before.a;
    expect(slugs(name)).toEqual(before);
    expect(store.get(`${name}/other`)).not.toHaveProperty("slug");
  });

  it("BH-81 freezing one URL does not renumber another", async () => {
    ["Ozon", "Ozon", "Ozon 2", "Ozon"].forEach((title, i) =>
      store.set(`articles/${"abfe"[i]}`, { title, createdAt: day(i + 1) }),
    );
    const before = slugs("articles");
    expect(before).toEqual({ a: "ozon", b: "ozon-2", f: "ozon-2-2", e: "ozon-3" });
    await deleteContent(articleCollection, "a");
    delete before.a;
    expect(slugs("articles")).toEqual(before);
  });

  it("deleting a draft changes nothing else", async () => {
    store.set("articles/a", { title: "Aynı", status: "pending", createdAt: day(1) });
    store.set("articles/b", { title: "Aynı", createdAt: day(2) });
    await deleteContent(articleCollection, "a");
    expect(store.get("articles/b")).not.toHaveProperty("slug");
  });
});

describe("BH-22 delete succeeds when no storage bucket is configured", () => {
  it("does not throw after the document is already gone", async () => {
    h.storage.mockReturnValue({
      bucket: () => {
        throw new Error("Bucket name not specified or invalid.");
      },
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(deleteImage("https://x/y", null)).resolves.toBeUndefined();
    store.set("videos/v", { title: "V" });
    store.set("services/s", { title: "S" });
    expect(await deleteContent(serviceCollection, "s")).toEqual({});
    log.mockRestore();
  });
});

describe("BH-23 browser CRLF line breaks do not count twice", () => {
  it("accepts a summary at the limit and stores plain line breaks", async () => {
    const summary = `${"a".repeat(299)}\r\n${"b".repeat(300)}`;
    await expect(
      saveContent(articleCollection, null, form({ title: "T", summary, content: "x\r\ny" })),
    ).rejects.toThrow("REDIRECT:/admin/makaleler");
    expect(store.get("articles/new")).toMatchObject({
      summary: summary.replace("\r\n", "\n"),
      content: "x\ny",
    });
  });
});

describe("BH-170 a form opened earlier does not overwrite newer text", () => {
  const cases = [
    {
      name: "service",
      path: "services/d1",
      config: serviceCollection,
      Page: EditServicePage,
      stored: { title: "Başlık", description: "eski", summary: "unused old field" },
      typed: { title: "Başlık", description: "eski + benim eklediğim" },
      newer: { description: "başkasının yeni metni" },
    },
    {
      name: "article",
      path: "articles/d1",
      config: articleCollection,
      Page: EditArticlePage,
      stored: { title: "Başlık", summary: "ö", content: "eski", citations: ["a", "", 5], description: "unused old field", status: "pending" },
      typed: { title: "Başlık", summary: "ö", content: "eski + benim eklediğim", citations: "a" },
      newer: { citations: ["a", "yeni kaynak"] },
    },
  ];

  it.each(cases)("$name", async ({ path, config, Page, stored, typed, newer }) => {
    store.set(path, { ...stored, createdAt: day(1) });
    const html = renderToStaticMarkup(await Page({ params: Promise.resolve({ id: "d1" }) }));
    const hidden = html.match(/<input type="hidden" name="version" value="([^"]*)"/)?.[1] ?? "";
    const save = () => saveContent(config, "d1", form({ ...typed, version: hidden }));

    store.set(path, { ...store.get(path), ...newer });
    expect((await save()).error).toMatch(/değiştirildi/);
    expect(store.get(path)).toMatchObject(newer);

    // A change of anything but the text (approval, image) does not block saving,
    // and neither does repeating a save whose answer was lost.
    store.set(path, { ...stored, createdAt: day(1), updatedAt: day(2), status: "scheduled" });
    await expect(save()).rejects.toThrow("REDIRECT:");
    await expect(save()).rejects.toThrow("REDIRECT:");
    expect(store.get(path)).toMatchObject({ title: "Başlık" });
  });
});
