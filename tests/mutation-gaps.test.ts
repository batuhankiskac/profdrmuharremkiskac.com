// Behaviour that no other test noticed when it was changed (mutation testing).
import sharp from "sharp";
import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ db: vi.fn(), storage: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ unstable_cache: (read: () => unknown) => read }));
vi.mock("@/lib/firebase-admin", () => ({ getAdminDb: h.db, getAdminStorage: h.storage }));

import { resolveServiceParam } from "@/lib/content";
import { deleteImage, uploadImage } from "@/lib/uploads";

const save = vi.fn();
const remove = vi.fn();
const file = vi.fn((path: string) => ({ save, delete: () => remove(path) }));

beforeEach(() => {
  vi.clearAllMocks();
  save.mockResolvedValue(undefined);
  h.storage.mockReturnValue({ bucket: () => ({ name: "own", file }) });
});

async function picture(width: number, height: number, name = "Şeker Ölçümü.png") {
  const bytes = await sharp({
    create: { width, height, channels: 3, background: "#abc" },
  }).png().toBuffer();
  return new File([new Uint8Array(bytes)], name, { type: "image/png" });
}

describe("image upload", () => {
  it("stores a webp of at most 1600 px and returns its download address", async () => {
    const { imageUrl, imagePath } = await uploadImage(await picture(2000, 1000), "articles");
    expect(imagePath).toMatch(/^articles\/\d+-[a-z0-9-]+\.webp$/);
    const [bytes, options] = save.mock.calls[0];
    expect(await sharp(bytes).metadata()).toMatchObject({ format: "webp", width: 1600, height: 800 });
    const token = options.metadata.metadata.firebaseStorageDownloadTokens;
    expect(imageUrl).toBe(
      `https://firebasestorage.googleapis.com/v0/b/own/o/${encodeURIComponent(imagePath)}?alt=media&token=${token}`,
    );
  });

  it("does not enlarge a small picture", async () => {
    await uploadImage(await picture(300, 200), "services");
    expect(await sharp(save.mock.calls[0][0]).metadata()).toMatchObject({ width: 300, height: 200 });
  });

  it("checks the content, not only the declared type", async () => {
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'], "a.png", {
      type: "image/png",
    });
    await expect(uploadImage(svg, "articles")).rejects.toThrow();
    expect(save).not.toHaveBeenCalled();
  });

  it("explains a missing bucket and passes other errors on", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    save.mockRejectedValueOnce(Object.assign(new Error("x"), { code: 404 }));
    await expect(uploadImage(await picture(9, 9), "articles")).rejects.toThrow("etkin değil");
    save.mockRejectedValueOnce(new Error("network"));
    await expect(uploadImage(await picture(9, 9), "articles")).rejects.toThrow("network");
  });
});

describe("image removal", () => {
  const url = (bucket: string) =>
    `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/articles%2Fa.webp?alt=media&token=t`;

  it.each([
    ["the stored path", url("own"), "articles/b.webp", ["articles/b.webp"]],
    ["the address of the own bucket", url("own"), null, ["articles/a.webp"]],
    ["nothing in another bucket", url("other"), null, []],
    ["nothing without an image", null, null, []],
  ])("removes %s", async (_name, imageUrl, imagePath, removed) => {
    await deleteImage(imageUrl, imagePath);
    expect(remove.mock.calls.flat()).toEqual(removed);
  });
});

it("a service opens by slug, and its old id redirects there", async () => {
  const docs = [
    { id: "id1", data: () => ({ title: "Ozon Tedavisi", description: "d" }) },
    { id: "id2", data: () => ({ title: "Başka", description: "d", slug: "kayitli-adres" }) },
  ];
  const query = { get: async () => ({ docs }) };
  h.db.mockReturnValue({ collection: () => ({ ...query, select: () => query }) });
  expect(await resolveServiceParam("ozon-tedavisi")).toMatchObject({
    service: { id: "id1" },
    redirectTo: null,
  });
  expect((await resolveServiceParam("kayitli-adres"))?.service.id).toBe("id2");
  expect((await resolveServiceParam("id2"))?.redirectTo).toBe("/hizmetler/kayitli-adres");
  expect(await resolveServiceParam("yok")).toBeNull();
});
