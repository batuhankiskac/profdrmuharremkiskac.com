// Article bodies written before slug URLs link to /makaleler/<firestore-id> and
// /hizmetler/<firestore-id>. Those addresses redirect, so crawlers reached the
// pages only through a 308. Stored content stays as it is; the address is
// replaced with the current one at render time. Unknown ids are left alone.
const ID_LINK =
  /((?:https?:\/\/(?:www\.)?profdrmuharremkiskac\.com)?)\/(makaleler|hizmetler)\/([A-Za-z0-9_-]+)(?![A-Za-z0-9_/-])/g;

type Linked = { id: string; slug?: string | null };

export function withCurrentLinks(
  markdown: string,
  articles: readonly Linked[],
  services: readonly Linked[],
): string {
  const slugs = {
    makaleler: new Map(articles.map((item) => [item.id, item.slug])),
    hizmetler: new Map(services.map((item) => [item.id, item.slug])),
  };
  return markdown.replace(ID_LINK, (match, origin: string, section: string, id: string) => {
    const slug = slugs[section as keyof typeof slugs].get(id);
    return slug ? `${origin}/${section}/${slug}` : match;
  });
}
