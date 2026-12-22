// BH-53: the seed script, run in dry-run mode without a token (no network).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

const script = new URL("../scripts/seed/seed-services.mjs", import.meta.url).pathname;
const env = { PATH: process.env.PATH, NODE_ENV: "test", FIREBASE_PROJECT_ID: "demo" } as const;

it("BH-240 a mistyped option stops the script instead of writing", () => {
  // Without a network the write itself would fail, but with another message.
  expect(() =>
    execFileSync(process.execPath, [script, "--dryrun"], {
      env: { ...env, ACCESS_TOKEN: "x" },
      encoding: "utf8",
      stdio: "pipe",
    }),
  ).toThrow("Unknown option: --dryrun");
});

it("skips a second doc with the same title or slug in one file", () => {
  const dir = mkdtempSync(join(tmpdir(), "seed-"));
  try {
    const file = join(dir, "dup.json");
    const doc = (id: string, title: string, slug: string) => ({ id, fields: { title, slug } });
    writeFileSync(file, JSON.stringify({
      collection: "services",
      docs: [doc("a", "X", "x"), doc("b", "X", "y"), doc("c", "Z", "x"), doc("d", "Q", "q"), doc("e", "Q!", "q-2")],
    }));
    const out = execFileSync(process.execPath, [script, "--dry-run", file], {
      env,
      encoding: "utf8",
    });
    // BH-240: "Q!" gets the same address as "Q".
    expect(out).toContain("NOT checked");
    expect(out.match(/would create services\/(\w)/g)).toEqual([
      "would create services/a",
      "would create services/d",
    ]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
