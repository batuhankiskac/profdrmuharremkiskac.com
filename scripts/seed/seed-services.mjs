// Adds the service docs in services-2026-12.json to Firestore via the REST API.
//
// Safe to re-run: every doc has a fixed id and is written with the
// precondition "document must not exist", so an existing doc is skipped and
// never modified. Docs whose title or slug already belongs to another service
// are skipped too. Nothing is ever updated or deleted.
//
// Usage:
//   ACCESS_TOKEN="$(gcloud auth print-access-token)" \
//   FIREBASE_PROJECT_ID=<project-id> \
//   node scripts/seed/seed-services.mjs [--dry-run] [file.json]
//
// The project id is read from FIREBASE_PROJECT_ID, then
// NEXT_PUBLIC_FIREBASE_PROJECT_ID, then the same keys in .env.local / .env.

import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
// A mistyped --dry-run must not write.
const unknown = args.find((arg) => arg.startsWith("-") && arg !== "--dry-run");
if (unknown) throw new Error(`Unknown option: ${unknown}`);
const file = resolve(args.find((arg) => !arg.startsWith("--")) ?? resolve(here, "services-2026-12.json"));

function envFileValue(key) {
  for (const name of [".env.local", ".env"]) {
    const path = resolve(root, name);
    if (!existsSync(path)) continue;
    const line = readFileSync(path, "utf8")
      .split(/\r?\n/)
      .find((row) => row.trim().startsWith(`${key}=`));
    if (line) return line.slice(line.indexOf("=") + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return undefined;
}

const projectId =
  process.env.FIREBASE_PROJECT_ID ||
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
  envFileValue("FIREBASE_PROJECT_ID") ||
  envFileValue("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
const token = process.env.ACCESS_TOKEN;

if (!projectId) throw new Error("Project id missing: set FIREBASE_PROJECT_ID.");
if (!token && !dryRun) throw new Error("ACCESS_TOKEN missing (gcloud auth print-access-token).");

const seed = JSON.parse(readFileSync(file, "utf8"));
const collection = seed.collection;
if (collection !== "services") throw new Error(`Unexpected collection: ${collection}`);

const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
const docName = (id) =>
  `projects/${projectId}/databases/(default)/documents/${collection}/${id}`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

function toValue(value) {
  if (value === null) return { nullValue: null };
  if (typeof value === "string") return { stringValue: value };
  if (typeof value === "boolean") return { booleanValue: value };
  if (Number.isInteger(value)) return { integerValue: String(value) };
  if (typeof value === "number") return { doubleValue: value };
  throw new Error(`Unsupported field value: ${JSON.stringify(value)}`);
}

async function api(url, init = {}) {
  const response = await fetch(url, { ...init, headers });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, body };
}

// Existing titles/slugs, so a doc created by hand in the admin is not duplicated.
async function existingServices() {
  const found = [];
  let pageToken = "";
  do {
    const query = `pageSize=300&mask.fieldPaths=title&mask.fieldPaths=slug${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const { status, body } = await api(`${base}/${collection}?${query}`);
    if (status !== 200) throw new Error(`List failed (${status}): ${JSON.stringify(body)}`);
    for (const doc of body.documents ?? []) {
      found.push({
        id: doc.name.split("/").pop(),
        title: doc.fields?.title?.stringValue ?? "",
        slug: doc.fields?.slug?.stringValue ?? "",
      });
    }
    pageToken = body.nextPageToken ?? "";
  } while (pageToken);
  return found;
}

const existing = token ? await existingServices() : [];
if (!token) console.log("ACCESS_TOKEN missing: existing services are NOT checked.");
// Titles that differ only in punctuation get the same address.
const normalize = (text) =>
  text.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
let created = 0;
let skipped = 0;

for (const { id, fields } of seed.docs) {
  const clash = existing.find(
    (doc) =>
      doc.id === id ||
      (fields.slug && doc.slug === fields.slug) ||
      normalize(doc.title) === normalize(fields.title),
  );
  if (clash) {
    console.log(`skip  ${id}: already present as ${clash.id} (${clash.title})`);
    skipped++;
    continue;
  }
  // Later docs of the same file are checked against this one too.
  existing.push({ id, title: fields.title, slug: fields.slug ?? "" });
  if (dryRun) {
    console.log(`would create ${collection}/${id} -> /hizmetler/${fields.slug}`);
    continue;
  }
  const write = {
    update: {
      name: docName(id),
      fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, toValue(value)])),
    },
    currentDocument: { exists: false },
    updateTransforms: (seed.serverTimestampFields ?? []).map((fieldPath) => ({
      fieldPath,
      setToServerValue: "REQUEST_TIME",
    })),
  };
  const { status, body } = await api(`${base}:commit`, {
    method: "POST",
    body: JSON.stringify({ writes: [write] }),
  });
  if (status === 200) {
    console.log(`created ${collection}/${id} -> /hizmetler/${fields.slug}`);
    created++;
  } else if (status === 409 || body?.error?.status === "ALREADY_EXISTS" || body?.error?.status === "FAILED_PRECONDITION") {
    console.log(`skip  ${id}: already exists`);
    skipped++;
  } else {
    throw new Error(`Create ${id} failed (${status}): ${JSON.stringify(body)}`);
  }
}

console.log(`${dryRun ? "dry run, " : ""}created ${created}, skipped ${skipped}, project ${projectId}`);
