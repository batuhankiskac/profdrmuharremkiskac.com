import type { ComponentProps } from "react";
import type ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type MarkdownProps = ComponentProps<typeof ReactMarkdown>;

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
}

// HTML in content is shown as text, never rendered. Two harmless pieces are
// common in Markdown and get their meaning back: <br> (the only line break
// possible inside a table cell) and comments.
function plainHtml() {
  const walk = (node: MdastNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child): MdastNode[] => {
      const html = child.type === "html" ? (child.value ?? "").trim() : "";
      if (/^<br\s*\/?>$/i.test(html)) return [{ type: "break" }];
      if (/^<!--(?:(?!-->)[\s\S])*-->$/.test(html)) return [];
      walk(child);
      return [child];
    });
  };
  return walk;
}

// Only ~~text~~ is struck through: "1~2 kez, 3~4 hafta" are ranges.
export const contentRemarkPlugins: MarkdownProps["remarkPlugins"] = [
  [remarkGfm, { singleTilde: false }],
  plainHtml,
];

export const contentRehypeOptions = {
  footnoteLabel: "Dipnotlar",
  footnoteBackLabel: (index: number) => `Metindeki ${index + 1}. dipnota dön`,
} satisfies MarkdownProps["remarkRehypeOptions"];
