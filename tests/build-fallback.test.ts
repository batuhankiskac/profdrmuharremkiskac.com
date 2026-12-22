// BH-121: a list prerendered empty because the build could not read Firestore
// must not stay public for the full revalidation period after a deployment.
import { afterEach, expect, it, vi } from "vitest";

const periods = vi.hoisted(() => [] as number[]);
const db = vi.hoisted(() => ({ value: null as unknown }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/firebase-admin", () => ({ getAdminDb: () => db.value }));
vi.mock("next/cache", () => ({
  // Like Next.js, the page inherits the shortest period of what it read.
  unstable_cache:
    (fn: () => unknown, _key: string[], options: { revalidate: number }) => () => {
      periods.push(options.revalidate);
      return fn();
    },
}));

import { getArticles, getServices, getVideos } from "@/lib/content";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  periods.length = 0;
  db.value = null;
});

const failing = {
  collection: () => {
    const query = { select: () => query, get: async () => Promise.reject(new Error("down")) };
    return query;
  },
};

it.each([
  ["without Firebase settings", null],
  ["while Firestore fails", failing],
])("a build %s asks for an early refresh", async (_name, value) => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("NEXT_PHASE", "phase-production-build");
  db.value = value;
  for (const read of [getArticles, getServices, getVideos]) {
    periods.length = 0;
    expect(await read()).toEqual([]);
    expect(Math.min(...periods)).toBe(1);
  }
});

it("a running site without Firebase settings keeps the normal period", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  expect(await getArticles()).toEqual([]);
  expect(Math.min(...periods)).toBe(300);
});
