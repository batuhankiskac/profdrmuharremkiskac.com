// Parts of the source that are not shown as body text: comments, footnotes.
function withoutHidden(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\[\^[^\]\s]+\]:.*$/gm, "")
    .replace(/\[\^[^\]\s]+\]/g, "");
}

// "2. trimesterde ..." starts a sentence, "2. eGFR" or "2. Kan" a list item.
export const startsLikeSentence = (text: string) => /^[a-zçğıöşü]+(?![\p{L}-])/u.test(text);

// A sentence keeps its number; list numbers go. Same idea as writtenNumbers()
// in markdown-plugins.ts.
function withoutListNumbers(markdown: string): string {
  const markers = [...markdown.matchAll(/^([ \t]*)(\d+)[.)][ \t]+(?=(\S+))/gm)].map((match) => ({
    indent: match[1].length,
    number: Number(match[2]),
    start: match.index,
    end: match.index + match[0].length,
    sentence: startsLikeSentence(match[3]),
  }));
  type Marker = (typeof markers)[number];
  const isNextStep = (a?: Marker, b?: Marker) => {
    if (!a || !b) return false;
    // Only lines that belong to the item itself, such as a nested list, between.
    const lines = markdown.slice(a.end, b.start).split("\n").slice(1, -1);
    const adjacent = lines.every((line) => !line.trim() || line.search(/\S/) > a.indent);
    return (
      (adjacent && a.number === b.number) ||
      (b.number === a.number + 1 && (adjacent || !b.sentence))
    );
  };
  // The next marker with the same indentation is the next item of the list.
  const nextOf = new Map<Marker, Marker>();
  const previousOf = new Map<Marker, Marker>();
  const lastAt = new Map<number, Marker>();
  for (const marker of markers) {
    const previous = lastAt.get(marker.indent);
    if (previous) {
      nextOf.set(previous, marker);
      previousOf.set(marker, previous);
    }
    lastAt.set(marker.indent, marker);
  }
  const firstItem = markdown.search(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]/m);
  let result = "";
  let position = 0;
  for (const marker of markers) {
    const lineBefore = markdown.slice(
      markdown.lastIndexOf("\n", marker.start - 2) + 1,
      marker.start,
    );
    const isListItem =
      isNextStep(previousOf.get(marker), marker) ||
      isNextStep(marker, nextOf.get(marker)) ||
      // Inside another list item.
      (marker.indent > 1 && firstItem < marker.start) ||
      /^[ \t]*[-*+][ \t]/.test(lineBefore);
    result += markdown.slice(position, isListItem ? marker.start : marker.end);
    position = marker.end;
  }
  return result + markdown.slice(position);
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
