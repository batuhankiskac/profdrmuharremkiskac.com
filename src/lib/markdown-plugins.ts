import type { ComponentProps } from "react";
import type ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type MarkdownProps = ComponentProps<typeof ReactMarkdown>;

interface MdastNode {
  type: string;
  ordered?: boolean | null;
  start?: number | null;
  value?: string;
  children?: MdastNode[];
}

// HTML in content is shown as text, never rendered. Two harmless pieces are
// common in Markdown and get their meaning back: <br> (the only line break
// possible inside a table cell) and comments.
function plainHtml(this: { parse: (markdown: string) => unknown }) {
  const walk = (node: MdastNode) => {
    if (!node.children) return;
    node.children = node.children.flatMap((child): MdastNode[] => {
      const html = child.type === "html" ? (child.value ?? "").trim() : "";
      if (/^<br\s*\/?>$/i.test(html)) return [{ type: "break" }];
      if (/^<!--(?:(?!-->)[\s\S])*-->$/.test(html)) return [];
      // At the start of a block they turn all of it into HTML, including the
      // Markdown that follows, so the rest is parsed again.
      const rest = html.replace(/^(?:<br\s*\/?>|<!--[\s\S]*?-->)\s*/i, "");
      if (rest !== html) {
        const tree = this.parse(rest) as MdastNode;
        walk(tree);
        const lineBreak = html.startsWith("<!--") ? [] : [{ type: "break" }];
        return [...lineBreak, ...(tree.children ?? [])];
      }
      walk(child);
      return [child];
    });
  };
  return walk;
}

// "2. trimesterde ..." is a sentence, although Markdown reads a list with the
// item number 2. A single item is a list only as a step of a longer one.
function ordinalSentences() {
  const isOrdered = (node: MdastNode) => node.type === "list" && Boolean(node.ordered);
  const walk = (node: MdastNode) => {
    if (!node.children) return;
    const numbers = new Set(
      node.children
        .filter(isOrdered)
        .flatMap(({ start, children }) =>
          (children ?? []).map((_, index) => (start ?? 1) + index),
        ),
    );
    node.children = node.children.map((child) => {
      walk(child);
      const number = child.start ?? 1;
      const [item, ...otherItems] = child.children ?? [];
      const [paragraph, ...rest] = item?.children ?? [];
      if (
        !isOrdered(child) ||
        otherItems.length > 0 ||
        rest.length > 0 ||
        paragraph?.type !== "paragraph" ||
        numbers.has(number - 1) ||
        numbers.has(number + 1)
      ) {
        return child;
      }
      return {
        ...paragraph,
        children: [{ type: "text", value: `${number}. ` }, ...(paragraph.children ?? [])],
      };
    });
  };
  return walk;
}

// A paragraph pasted with a first-line indent is not a code block; ``` still is.
function noIndentedCode(this: { data: () => object }) {
  const data = this.data() as { micromarkExtensions?: object[] };
  (data.micromarkExtensions ??= []).push({ disable: { null: ["codeIndented"] } });
}

// Only ~~text~~ is struck through: "1~2 kez, 3~4 hafta" are ranges.
export const contentRemarkPlugins: MarkdownProps["remarkPlugins"] = [
  [remarkGfm, { singleTilde: false }],
  noIndentedCode,
  plainHtml,
  ordinalSentences,
];

export const contentRehypeOptions = {
  footnoteLabel: "Dipnotlar",
  footnoteBackLabel: (index: number) => `Metindeki ${index + 1}. dipnota dön`,
} satisfies MarkdownProps["remarkRehypeOptions"];
