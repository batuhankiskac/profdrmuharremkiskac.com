// Parts of the source that are not shown as body text: comments, footnotes.
function withoutHidden(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\[\^[^\]\s]+\]:.*$/gm, "")
    .replace(/\[\^[^\]\s]+\]/g, "");
}

// "2. trimesterde ..." is a sentence and keeps its number; list numbers go.
// Same rule as ordinalSentences() in markdown-plugins.ts.
function withoutListNumbers(markdown: string): string {
  const pattern = /^\s*(\d+)[.)]\s+/gm;
  const numbers = new Set([...markdown.matchAll(pattern)].map((m) => Number(m[1])));
  return markdown.replace(pattern, (marker, digits, offset: number) => {
    const number = Number(digits);
    const afterItem = /(?:^|\n)\s*[-*+]\s[^\n]*\n$/.test(markdown.slice(0, offset));
    return afterItem || numbers.has(number - 1) || numbers.has(number + 1) ? "" : marker;
  });
}

export function stripMarkdown(markdown: string): string {
  return withoutListNumbers(withoutHidden(markdown))
    .replace(/```[\s\S]*?```/g, " ")
    // Bağlantı adresindeki dengeli parantezler (wiki/Foo_(bar)) de tüketilir.
    .replace(/!\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    .replace(/\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, "$1")
    // Otomatik bağlantılar (<https://...>) adres olarak korunur.
    .replace(/<((?:https?:\/\/|mailto:)[^\s<>]+)>/gi, "$1")
    .replace(/<([^\s<>@]+@[^\s<>]+\.[^\s<>]+)>/g, "$1")
    // Yalnızca gerçek HTML etiketleri silinir; "5 < 7 ve > 3" korunur.
    .replace(/<\/?[a-z][^>]*>/gi, " ")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*(?:[-*_]\s*){3,}$/gm, " ")
    .replace(/`([^`]*)`/g, "$1")
    // Kelime içindeki _ ve * (snake_case, 2*3*4) vurgu sayılmaz.
    .replace(
      /(?<![\p{L}\p{N}*_\\])(\*\*|__)(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu,
      "$2",
    )
    .replace(
      /(?<![\p{L}\p{N}*_\\])([*_])(?=\S)(.+?)(?<=\S)\1(?![\p{L}\p{N}*_])/gu,
      "$2",
    )
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

// Metin bir başlıkla açılıyorsa (hizmet içerikleri böyle) başlık özete
// karışmaz; ardından gövde metni yoksa başlık korunur.
function withoutLeadingHeading(markdown: string): string {
  const rest = markdown.replace(/^\s*#{1,6}\s+[^\n]*\n+/, "");
  return rest.trim() ? rest : markdown;
}

export function excerpt(markdown: string, max = 160): string {
  const plain = stripMarkdown(withoutLeadingHeading(withoutHidden(markdown)));
  if (plain.length <= max) return plain;

  const cut = plain.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = (lastSpace > max * 0.5 ? cut.slice(0, lastSpace) : cut)
    .replace(/[\s.,;:!?\-–—]+$/, "");
  return `${trimmed}…`;
}
