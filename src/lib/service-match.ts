// Pure topic -> service matcher (no server-only import) used in both
// directions: an article page links to its service, a service page lists the
// articles on its topic. Rules are ordered: the method (ozon, hacamat, ...)
// wins over the condition, so "Diyabette ozon tedavisi" goes to ozon.
// Patterns are written against ASCII-folded text (see text()).
// `slug` is the service slug prefix (lib/slug.ts derives it from the title).

const RULES: { slug: string; pattern: RegExp }[] = [
  { slug: "ozon", pattern: /ozon/ },
  { slug: "kupa-tedavisi-hacamat", pattern: /hacamat|kupa/ },
  { slug: "noralterapi", pattern: /noral/ },
  { slug: "biorezonans", pattern: /biyorezonans|biorezonans/ },
  { slug: "prp", pattern: /\bprp\b|\bcgf\b|trombosit/ },
  {
    slug: "iv-intravenoz",
    pattern: /damar ?(dan|ici)|\biv\b|intravenoz|serum|glutatyon|c vitamini|vitamin c|alfa lipoik/,
  },
  { slug: "kinezyoloji", pattern: /kinezyoloji/ },
  { slug: "sibo", pattern: /sibo|bagirsak|siskinl|\bgaz\b|hazimsizlik|irritabl/ },
  { slug: "tip-1-diyabet", pattern: /tip ?1\b|insulin pompasi|\bcgm\b|sensor/ },
  { slug: "tip-2-diyabet", pattern: /diyabet|seker hastaligi|kan sekeri|insulin direnci|hba1c/ },
  { slug: "tiroid", pattern: /tiroid|guatr|hasimoto|hashimoto/ },
  { slug: "saglikli-kilo-verme", pattern: /kilo|obezite|zayifla/ },
  { slug: "sac-dokulmesi", pattern: /\bsac\b/ },
  { slug: "fonksiyonel-tip", pattern: /fonksiyonel|fitoterapi|beslenme/ },
];
// Everything else (tansiyon, kolesterol, karaciğer, ...) is internal medicine.
const FALLBACK = "dahili-hastaliklar";

type Topic = { title: string; keywords?: string[] };
type ServiceRef = { id: string; slug?: string | null; title: string };

// ASCII-folded, lowercase text: "SIBO", "SİBO" and the slug "sibo" all match.
function text(topic: Topic): string {
  return [topic.title, ...(topic.keywords ?? [])]
    .join(" ")
    .replace(/[İIı]/g, "i")
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğöşüâîû]/g, (ch) => "cgosuaiu"["çğöşüâîû".indexOf(ch)])
    .replace(/[^a-z0-9]+/g, " ");
}

function bySlugPrefix<T extends ServiceRef>(services: readonly T[], prefix: string): T | null {
  return services.find((service) => (service.slug ?? "").startsWith(prefix)) ?? null;
}

export function serviceForTopic<T extends ServiceRef>(
  topic: Topic,
  services: readonly T[],
): T | null {
  const haystack = text(topic);
  for (const rule of RULES) {
    if (!rule.pattern.test(haystack)) continue;
    const match = bySlugPrefix(services, rule.slug);
    if (match) return match;
  }
  return bySlugPrefix(services, FALLBACK);
}

// Articles whose matched service is `service`, in the given (newest-first) order.
export function articlesForService<A extends Topic, T extends ServiceRef>(
  service: T,
  articles: readonly A[],
  services: readonly T[],
  limit = 6,
): A[] {
  return articles
    .filter((article) => serviceForTopic(article, services)?.id === service.id)
    .slice(0, limit);
}
