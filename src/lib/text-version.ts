import { createHash } from "node:crypto";
import type { ContentCollection } from "./content-collections";
import { toArticle, toService, type RawDocument } from "./normalize";

// Fingerprint of the text an admin can edit. The edit form carries the one it
// was filled from, so that saving can tell whether the stored text has changed
// since. Only fields shown in the form count; status, dates, the image and
// leftover fields do not.
export function textVersion(
  collection: ContentCollection,
  data: RawDocument,
): string {
  let shown: unknown[];
  if (collection === "articles") {
    const { title, summary, content, citations } = toArticle("", data);
    shown = [title, summary, content, citations];
  } else {
    const { title, description } = toService("", data);
    shown = [title, description];
  }
  return createHash("sha256").update(JSON.stringify(shown)).digest("hex");
}
