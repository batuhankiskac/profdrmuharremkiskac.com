// Pure topic -> service matcher (no server-only import) used in both
// directions: an article page links to its service, a service page lists the
// articles on its topic. Rules are ordered: the method (ozon, hacamat, ...)
// wins over the condition, so "Diyabette ozon tedavisi" goes to ozon.
// A rule whose service does not exist (yet) is skipped, so the next matching
// rule or the fallback still applies.
// Patterns are written against ASCII-folded text (see text()).
// `slug` is the service slug prefix (lib/slug.ts derives it from the title).

// "saç" with its suffixes, but not "saçma".
const HAIR = String.raw`\bsac(?:lar\w*|i\w*|a|ta|tan|kiran\w*)?\b`;

const RULES: { slug: string; pattern: RegExp }[] = [
  { slug: "ozon", pattern: /ozon/ },
  { slug: "kupa-tedavisi-hacamat", pattern: /hacamat|\bkupa/ },
  { slug: "noralterapi", pattern: /noral(?! tup)/ },
  { slug: "biorezonans", pattern: /biyorezonans|biorezonans/ },
  { slug: "prp", pattern: /\bprp\b|\bcgf\b|trombosit\w* zengin/ },
  {
    slug: "iv-intravenoz",
    // "serum" is a drip, except in names of blood values ("serum ferritin").
    pattern:
      /damar ?(dan|ici)|\biv\b|intravenoz|serum(?! ferritin| kreatinin| potasyum| sodyum| kalsiyum| elektrolit| lipid| glukoz| albumin| demiri?\b(?! tedavi| takviye)|(?! (?:tedavi|takviye|uygulama|sonrasi|verilen|ile\b|icin\b))( \w+){1,3} (duzey|seviye|deger|yuksek|dusuk))|glutatyon|c vitamini|vitamin c|alfa lipoik/,
  },
  // Mezotherapy: the specific pages first, then the parent page.
  { slug: "lokal-lipoliz", pattern: /lokal lipoliz|lipoliz\w* (igne|enjeksiyon|tedavi|uygulama)|bolgesel yag\w* (erit|igne|enjeksiyon|(icin )?mezoterapi)/ },
  { slug: "gidi-eritme", pattern: /\bgidi\b|cene alti yag/ },
  { slug: "sac-mezoterapisi", pattern: new RegExp(`${HAIR}( \\w+){0,2} mezoterapi|mezoterapi ile sac`) },
  { slug: "cilt-mezoterapisi", pattern: /\bcilt\w*( \w+)? mezoterapi|mezoterapi ile cilt/ },
  { slug: "mezoterapi", pattern: /mezoterapi/ },
  { slug: "kinezyoloji", pattern: /kinezyoloji/ },
  { slug: "sibo", pattern: /sibo|ince bagirsak/ },
  { slug: "irritabl-bagirsak", pattern: /irritabl|huzursuz bagirsak|\bibs\b|spastik kolon|kabizlik|ishal/ },
  {
    slug: "reflu-gastrit",
    pattern: /reflu|gastrit|helikobakter|helicobacter|pylori|mide yanmasi|mide eksi|ulser(?!atif)|dispepsi/,
  },
  // Broad gut words stay with SIBO; if the IBS service is missing, the IBS
  // words above fall through to here.
  { slug: "sibo", pattern: /bagirsak|siskinl|\bgaz\b|hazimsizlik|irritabl/ },
  { slug: "tip-1-diyabet", pattern: /tip ?1\b|insulin pompasi|\bcgm\b|sensor/ },
  { slug: "insulin-direnci", pattern: /insulin direnci|prediyabet|gizli seker/ },
  { slug: "tip-2-diyabet", pattern: /diyabet|seker hastaligi|kan sekeri|insulin direnci|hba1c/ },
  { slug: "tiroid", pattern: /tiroid|guatr|hasimoto|hashimoto/ },
  {
    slug: "karaciger-yaglanmasi",
    pattern: /karaciger\w* (bolgesel )?yag|yagli karaciger|masld|nafld|\bmash\b|\bnash\b|steatoz|steatohepatit/,
  },
  {
    slug: "kolesterol",
    pattern: /kolesterol|dislipidemi|\blipid|trigliseri[dt]|\bldl\b|\bhdl\b|lipoprotein|hiperlipidemi/,
  },
  { slug: "hipertansiyon", pattern: /(?<!goz )tansiyon|kan basinci/ },
  {
    slug: "kansizlik",
    pattern: /kansizlik|\banemi|hemoglobin|demir eksik|serum demir|ferritin|\bb12\b|d vitamini|vitamin d\b|folik asit|folat/,
  },
  {
    slug: "romatolojik",
    pattern: /\bromat|otoimmun|\bgut\b|urik asit|lupus|artrit|vaskulit|sjogren|ankilozan|\bfmf\b/,
  },
  // An article that is about lipolysis itself, not one that mentions it.
  { slug: "lokal-lipoliz", pattern: /^lipoliz|mezolipoliz/ },
  { slug: "saglikli-kilo-verme", pattern: /kilo|obezite|zayifla/ },
  // Regional fat without a disease above.
  { slug: "lokal-lipoliz", pattern: /\blipoliz\b|bolgesel yag/ },
  { slug: "sac-dokulmesi", pattern: new RegExp(HAIR) },
  { slug: "fonksiyonel-tip", pattern: /fonksiyonel|fitoterapi|beslenme/ },
  { slug: "check-up", pattern: /\bcheck ?up/ },
];
// Everything else is internal medicine.
const FALLBACK = "dahili-hastaliklar";

type Topic = { title: string; keywords?: string[] };
type ServiceRef = { id: string; slug?: string | null; title: string };

// ASCII-folded, lowercase text: "SIBO", "SİBO" and the slug "sibo" all match.
// The separator keeps a pattern from running across two keywords.
function text(topic: Topic): string {
  return [topic.title, ...(topic.keywords ?? [])]
    .map(fold)
    .join(" | ");
}

function fold(value: string): string {
  return value
    .replace(/[İIı]/g, "i")
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğöşüâîû]/g, (ch) => "cgosuaiu"["çğöşüâîû".indexOf(ch)])
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// The list is newest first. The oldest match wins, so a new service with a similar
// name does not take over the articles of an established page.
function bySlugPrefix<T extends ServiceRef>(services: readonly T[], prefix: string): T | null {
  return services.findLast((service) => (service.slug ?? "").startsWith(prefix)) ?? null;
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
