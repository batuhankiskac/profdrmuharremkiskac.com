// BH-24: blank values copied from env-example.txt fall back like missing ones.
import { afterEach, expect, it, vi } from "vitest";
import { loadNextConfig } from "./load-next-config";

const initializeApp = vi.hoisted(() => vi.fn(() => ({})));
vi.mock("server-only", () => ({}));
vi.mock("firebase-admin/app", () => ({
  applicationDefault: vi.fn(),
  cert: (value: unknown) => value,
  getApp: vi.fn(),
  getApps: () => [],
  initializeApp,
}));
vi.mock("firebase-admin/auth", () => ({ getAuth: vi.fn(() => ({})) }));
vi.mock("firebase-admin/firestore", () => ({ getFirestore: vi.fn() }));
vi.mock("firebase-admin/storage", () => ({ getStorage: vi.fn() }));

afterEach(() => vi.unstubAllEnvs());

function blankServerValues() {
  vi.stubEnv("FIREBASE_PROJECT_ID", "");
  vi.stubEnv("FIREBASE_STORAGE_BUCKET", "");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID", "demo");
  vi.stubEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET", "demo.appspot.com");
}

it("firebase-admin uses the public project id and bucket", async () => {
  blankServerValues();
  vi.stubEnv("FIREBASE_CLIENT_EMAIL", "a@b.c");
  vi.stubEnv("FIREBASE_PRIVATE_KEY", "key");
  const { getAdminAuth } = await import("@/lib/firebase-admin");
  expect(getAdminAuth()).not.toBeNull();
  expect(initializeApp).toHaveBeenCalledWith(
    expect.objectContaining({ projectId: "demo", storageBucket: "demo.appspot.com" }),
  );
});

it("next/image is limited to the project's own bucket", async () => {
  blankServerValues();
  const config = await loadNextConfig();
  expect(config.images?.remotePatterns).toContainEqual(
    expect.objectContaining({ pathname: "/v0/b/demo.appspot.com/o/**" }),
  );
});
