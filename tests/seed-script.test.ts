// BH-53: the seed script, run in dry-run mode without a token (no network).
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";

it("skips a second doc with the same title or slug in one file", () => {
  const dir = mkdtempSync(join(tmpdir(), "seed-"));
  try {
    const file = join(dir, "dup.json");
    const doc = (id: string, title: string, slug: string) => ({ id, fields: { title, slug } });
    writeFileSync(file, JSON.stringify({
      collection: "services",
      docs: [doc("a", "X", "x"), doc("b", "X", "y"), doc("c", "Z", "x"), doc("d", "Q", "q")],
    }));
    const script = new URL("../scripts/seed/seed-services.mjs", import.meta.url).pathname;
    const out = execFileSync(process.execPath, [script, "--dry-run", file], {
      env: { PATH: process.env.PATH, NODE_ENV: "test", FIREBASE_PROJECT_ID: "demo" },
      encoding: "utf8",
    });
    expect(out.match(/would create services\/(\w)/g)).toEqual([
      "would create services/a",
      "would create services/d",
    ]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
