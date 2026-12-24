import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ContentDetail from "@/components/ContentDetail";
import {
  articlePath,
  getArticles,
  getServices,
  resolveServiceParam,
  servicePath,
} from "@/lib/content";
import { withCurrentLinks } from "@/lib/current-links";
import { otherServices } from "@/lib/related";
import { articlesForService } from "@/lib/service-match";
import { pageMetadata } from "@/lib/metadata";
import { detailSchema } from "@/lib/schema";
import { excerpt } from "@/lib/text";

type PageProps = { params: Promise<{ id: string }> };

// Build'de Firestore'a gidilmez; detay sayfaları ilk istekte üretilip ISR ile
// önbelleğe alınır. Bilinmeyen id'ler notFound() ile 404 döner.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { id } = await params;
  const resolved = await resolveServiceParam(id);
  if (!resolved) notFound();
  // Old /hizmetler/<firestore-id> URLs move permanently to the slug URL.
  if (resolved.redirectTo) permanentRedirect(resolved.redirectTo);
  const { service } = resolved;
  const path = servicePath(service);

  return pageMetadata({
    title: service.seoTitle?.trim() || service.title,
    description: service.metaDescription?.trim() || excerpt(service.description),
    path,
    image: service.imageUrl,
  });
}

// Bu rotayı saran bir loading.tsx/Suspense yoktur; notFound() yanıt akışı
// başlamadan çalışır ve gerçek 404 durum kodu döner.
export default async function ServiceDetailPage({ params }: PageProps) {
  const { id } = await params;
  const resolved = await resolveServiceParam(id);
  if (!resolved) notFound();
  // Old /hizmetler/<firestore-id> URLs move permanently to the slug URL.
  if (resolved.redirectTo) permanentRedirect(resolved.redirectTo);
  const { service } = resolved;
  const path = servicePath(service);
  const services = await getServices();
  const articles = await getArticles();
  const related = articlesForService(service, articles, services, 24).map(
    (article) => ({ href: articlePath(article), title: article.title }),
  );

  return (
    <ContentDetail
      backHref="/hizmetler"
      backLabel="Hizmetlere Dön"
      eyebrow="Hizmet"
      isService
      title={service.title}
      imageUrl={service.imageUrl}
      imageAlt={`${service.title} hizmeti`}
      schema={detailSchema({
        kind: "service",
        path,
        title: service.title,
        description: excerpt(service.description),
        imageUrl: service.imageUrl,
        createdAt: service.createdAt,
        updatedAt: service.updatedAt,
      })}
      markdown={withCurrentLinks(service.description, articles, services)}
      related={related}
      relatedTitle="Bu konudaki makaleler"
      moreServices={otherServices(service, services).map((item) => ({
        href: servicePath(item),
        title: item.title,
      }))}
    />
  );
}
