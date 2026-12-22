import { FieldValue, type CollectionReference, type DocumentData } from "firebase-admin/firestore";
import { redirect } from "next/navigation";
import { updateTag } from "next/cache";
import type { ContentCollectionConfig } from "./content-collections";
import { getAdminDb } from "./firebase-admin";
import { isPublic } from "./article-status";
import { toArticleSummary } from "./normalize";
import { assignSlugs, baseSlug, isValidSlug, slugify } from "./slug";
import { textVersion } from "./text-version";
import { deleteImage, uploadImage, type UploadedImage } from "./uploads";
import {
  assertDocumentId,
  FormError,
  validateImageFile,
} from "./validation";

export type FormState = { error?: string };

const CHANGED_MEANWHILE_MESSAGE =
  "Bu içerik, siz bu sayfayı açtıktan sonra değiştirildi (başka bir sekmede ya da yanıtı size ulaşmayan bir önceki kaydınızla); bu kayıt yapılmadı. Yazdıklarınızı kopyalayın, sayfayı yenileyip güncel metne ekleyin.";

function selectedFile(formData: FormData): File | null {
  const value = formData.get("image");
  return value instanceof File && value.size > 0 ? value : null;
}

function database() {
  const db = getAdminDb();
  if (!db) throw new FormError("Firebase Admin veritabanı yapılandırması eksik.");
  return db;
}

function currentImage(data: DocumentData) {
  return {
    imageUrl:
      typeof data.imageUrl === "string"
        ? data.imageUrl
        : typeof data.image === "string"
          ? data.image
          : null,
    imagePath: typeof data.imagePath === "string" ? data.imagePath : null,
  };
}

// The stored fields as the edit form would send them back untouched.
function resubmitted(config: ContentCollectionConfig, data: DocumentData, names: string[]) {
  const formData = new FormData();
  for (const name of names) {
    const value = data[name];
    formData.set(name, Array.isArray(value) ? value.join("\n") : String(value ?? ""));
  }
  try {
    return config.readFields(formData);
  } catch {
    return {};
  }
}

// A revised article can use the image of the article it replaces.
async function deleteUnusedImage(
  collection: CollectionReference,
  { imageUrl, imagePath }: ReturnType<typeof currentImage>,
) {
  try {
    if (imageUrl) {
      const users = await collection.where("imageUrl", "==", imageUrl).limit(1).get();
      if (!users.empty) return;
    }
  } catch (error) {
    // Unknown whether it is still needed: a file too many does no harm.
    console.error("Görselin kullanımı denetlenemedi, dosya silinmedi:", error);
    return;
  }
  await deleteImage(imageUrl, imagePath);
}

function errorState(error: unknown): FormState {
  if (error instanceof FormError) return { error: error.message };
  console.error("Admin işlemi başarısız:", error);
  return { error: "İşlem tamamlanamadı. Lütfen tekrar deneyin." };
}

export async function saveContent(
  config: ContentCollectionConfig,
  id: string | null,
  formData: FormData,
): Promise<FormState> {
  try {
    // Tüm alanlar, görsel yüklenmeden önce doğrulanır.
    const fields = config.readFields(formData);
    const image = selectedFile(formData);
    const invalidImage = image && validateImageFile(image);
    if (invalidImage) throw new FormError(invalidImage);

    const docId = id === null ? null : assertDocumentId(id);
    const db = database();
    const collectionRef = db.collection(config.collection);

    const uploaded: UploadedImage | null = image
      ? await uploadImage(image, config.folder)
      : null;
    let replaced: ReturnType<typeof currentImage> | null = null;
    try {
      if (docId) {
        const reference = collectionRef.doc(docId);
        // Okuma ve güncelleme tek işlemde yapılır; eşzamanlı düzenlemelerde
        // gerçekten değiştirilen önceki görsel silinir.
        replaced = await db.runTransaction(async (transaction) => {
          const snapshot = await transaction.get(reference);
          if (!snapshot.exists) throw new FormError(config.notFound);
          const data = snapshot.data()!;
          // The text changed after this form was opened, and not by an earlier
          // attempt of this same save.
          const openedFrom = formData.get("version");
          const version = (doc: DocumentData) => textVersion(config.collection, doc);
          if (
            typeof openedFrom === "string" &&
            ![openedFrom, version({ ...data, ...fields })].includes(version(data))
          ) {
            throw new FormError(CHANGED_MEANWHILE_MESSAGE);
          }
          const previous = currentImage(data);
          // Freeze the URL the article had before this edit (derived from the
          // previous title) the first time a slug-less doc is saved.
          const slugField =
            config.stableSlug && !isValidSlug(data.slug)
              ? {
                  slug: baseSlug({
                    id: docId,
                    title: typeof data.title === "string" ? data.title : "",
                  }),
                }
              : {};
          // The date is shown to visitors as the last update of the text.
          const untouched = { ...data, ...resubmitted(config, data, Object.keys(fields)) };
          const unchanged = !uploaded && version({ ...data, ...fields }) === version(untouched);
          transaction.update(reference, {
            ...fields,
            ...slugField,
            imageUrl: uploaded?.imageUrl ?? previous.imageUrl,
            imagePath: uploaded?.imagePath ?? previous.imagePath,
            ...(unchanged ? {} : { updatedAt: FieldValue.serverTimestamp() }),
          });
          return previous;
        });
      } else {
        const slug = config.stableSlug ? slugify(String(fields.title ?? "")) : "";
        await collectionRef.doc().set({
          ...fields,
          ...(slug ? { slug } : {}),
          imageUrl: uploaded?.imageUrl ?? null,
          imagePath: uploaded?.imagePath ?? null,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    } catch (error) {
      // The write can have succeeded although its answer is an error. The image
      // is then in use and stays.
      if (uploaded) await deleteUnusedImage(collectionRef, uploaded);
      throw error;
    }
    if (uploaded && replaced) {
      await deleteUnusedImage(collectionRef, replaced);
    }
  } catch (error) {
    const state = errorState(error);
    if (id !== null || error instanceof FormError) return state;
    // A second attempt would add the record twice.
    return {
      error:
        "İşlem tamamlanamadı, ancak kayıt yine de yapılmış olabilir. Tekrar denemeden önce yeni sekmede listeyi kontrol edin.",
    };
  }

  updateTag(config.cacheTag);
  redirect(config.listPath);
}

// Public slugs of same-titled documents are numbered by age (x, x-2, ...), so
// removing one would renumber the rest. Returns the slugs to store so every
// remaining public URL stays where it is.
function slugsToFreeze(
  docs: { id: string; data: () => DocumentData }[],
  deletedId: string,
): Map<string, string> {
  const now = new Date();
  const listed = docs
    .map((doc) => toArticleSummary(doc.id, doc.data()))
    .filter((item) => isPublic(item, now));
  const before = assignSlugs(listed);
  const rest = listed.filter((item) => item.id !== deletedId);
  const frozen = new Map<string, string>();
  // A stored slug can free the number of yet another document, so repeat until
  // nothing moves. Every pass stores at least one more slug.
  for (;;) {
    const after = assignSlugs(
      rest.map((item) => ({ ...item, slug: frozen.get(item.id) ?? item.slug })),
    );
    const moved = rest.filter(({ id }) => {
      const slug = before.get(id)!;
      return !frozen.has(id) && after.get(id) !== slug && isValidSlug(slug);
    });
    if (moved.length === 0) return frozen;
    for (const { id } of moved) frozen.set(id, before.get(id)!);
  }
}

// Silme hataları da kaydetme işlemleriyle aynı biçimde (Türkçe mesajlı FormState)
// döner; admin arayüzü bunu gösterebilir.
export async function deleteContent(
  config: ContentCollectionConfig,
  id: string,
): Promise<FormState> {
  try {
    const docId = assertDocumentId(id);
    const db = database();
    const collectionRef = db.collection(config.collection);
    const reference = collectionRef.doc(docId);
    const previous = await db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(reference);
      if (!snapshot.exists) return null;
      const frozen = config.stableSlug
        ? slugsToFreeze(
            (
              await transaction.get(
                collectionRef.select("title", "slug", "status", "createdAt", "publishAt"),
              )
            ).docs,
            docId,
          )
        : new Map<string, string>();
      transaction.delete(reference);
      for (const [id, slug] of frozen) {
        transaction.update(collectionRef.doc(id), { slug });
      }
      return currentImage(snapshot.data()!);
    });
    // Belge silindikten sonra etiket hemen güncellenir; görsel silme hatası
    // belgenin silinmiş olduğu gerçeğini değiştirmez.
    updateTag(config.cacheTag);
    if (previous) await deleteUnusedImage(collectionRef, previous);
    return {};
  } catch (error) {
    return errorState(error);
  }
}
