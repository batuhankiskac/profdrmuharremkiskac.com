// BH-120: the list pages must be readable without JavaScript. React moves a
// large Suspense boundary to a hidden element that only a script reveals.
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";

const items = vi.hoisted(() =>
  Array.from({ length: 20 }, (_, n) => ({
    id: `d${n}`,
    slug: `d${n}`,
    title: `Başlık ${n}`,
    summary: "Özet metni. ".repeat(20),
    description: "Açıklama metni. ".repeat(20),
    youtubeId: "aaaaaaaaaaa",
    imageUrl: null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: null,
  })),
);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/content", () => ({
  getArticles: async () => items,
  getServices: async () => items,
  getVideos: async () => items,
}));

function render(element: React.ReactNode): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _encoding, done) {
        html += chunk;
        done();
      },
      final(done) {
        resolve(html);
        done();
      },
    });
    const { pipe } = renderToPipeableStream(element, {
      onAllReady: () => pipe(sink),
      onError: reject,
    });
  });
}

it.each(["makaleler", "hizmetler", "videolar"])("/%s", async (section) => {
  const { default: Page } = await import(
    /* @vite-ignore */ `../src/app/(site)/${section}/page.tsx`
  );
  const html = await render(<Page />);
  expect(html).toContain("Başlık 19");
  expect(html).not.toMatch(/<div hidden/);
});
