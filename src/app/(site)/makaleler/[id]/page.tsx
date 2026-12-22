import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import ContentDetail from "@/components/ContentDetail";
import { effectiveModifiedAt, effectivePublishedAt } from "@/lib/article-status";
import {
  articlePath,
  getArticle,
  getArticles,
  getServices,
  resolveArticleParam,
  servicePath,
} from "@/lib/content";
import { withCurrentLinks } from "@/lib/current-links";
import { serviceForTopic } from "@/lib/service-match";
import { relatedArticles } from "@/lib/related";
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
  const { id: param } = await params;
  const resolved = await resolveArticleParam(param);
  if (!resolved) notFound();
  if (resolved.redirectTo) permanentRedirect(resolved.redirectTo);
  const article = await getArticle(resolved.id);
  if (!article) notFound();

  return pageMetadata({
    title: article.seoTitle?.trim() || article.title,
    description: article.metaDescription?.trim() || excerpt(article.summary),
    path: articlePath(resolved),
    image: article.imageUrl,
    type: "article",
    publishedTime: effectivePublishedAt(article),
    modifiedTime: effectiveModifiedAt(article),
  });
}

// Bu rotayı saran bir loading.tsx/Suspense yoktur; notFound() yanıt akışı
// başlamadan çalışır ve gerçek 404 durum kodu döner.
export default async function ArticleDetailPage({ params }: PageProps) {
  const { id: param } = await params;
  const resolved = await resolveArticleParam(param);
  if (!resolved) notFound();
  // Old /makaleler/<firestore-id> URLs move permanently to the slug URL.
  if (resolved.redirectTo) permanentRedirect(resolved.redirectTo);
  const article = await getArticle(resolved.id);
  if (!article) notFound();
  const path = articlePath(resolved);
  const services = await getServices();
  const articles = await getArticles();
  const matched = serviceForTopic(article, services);
  const service = matched ? { href: servicePath(matched), title: matched.title } : null;
  const related = relatedArticles(article, articles).map((item) => ({
    href: articlePath(item),
    title: item.title,
  }));

  return (
    <ContentDetail
      linkSisters
      backHref="/makaleler"
      backLabel="Makalelere Dön"
      eyebrow="Makale"
      title={article.title}
      imageUrl={article.imageUrl}
      imageAlt={`${article.title} makale kapak görseli`}
      date={effectivePublishedAt(article)}
      updatedAt={effectiveModifiedAt(article)}
      showAuthor
      schema={detailSchema({
        kind: "article",
        path,
        title: article.title,
        description: excerpt(article.summary),
        imageUrl: article.imageUrl,
        createdAt: article.createdAt,
        publishedAt: article.publishAt,
        updatedAt: article.updatedAt,
        citations: article.citations,
      })}
      markdown={withCurrentLinks(article.content, articles, services)}
      citations={article.citations}
      related={related}
      service={service}
    />
  );
}
