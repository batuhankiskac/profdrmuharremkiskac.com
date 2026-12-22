import type { ComponentProps } from "react";
import type ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type MarkdownProps = ComponentProps<typeof ReactMarkdown>;

interface MdastNode {
  type: string;
  ordered?: boolean | null;
  start?: number | null;
  position?: { start: { offset?: number } };
  value?: string;
  children?: MdastNode[];
}

// HTML in content is shown as text, never rendered. Two harmless pieces are
// common in Markdown and get their meaning back: <br> (the only line break
// possible inside a table cell) and comments.
function plainHtml(this: { parse: (markdown: string) => unknown }) {
  return (tree: MdastNode, file: { value: unknown }) => {
    // Needed by footnotes and reference links in a part that is parsed alone.
    const definitions = String(file.value).match(/^ {0,3}\[[^\]\n]+\]:.*$/gm)?.join("\n\n") ?? "";
    const parse = (markdown: string): MdastNode[] => {
      const source = `${markdown}\n\n${definitions}`;
      const part = this.parse(source) as MdastNode;
      keepWrittenNumbers(part, source);
      walk(part);
      return (part.children ?? []).filter(({ type }) => !/^(footnoteD|d)efinition$/.test(type));
    };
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
        const lineBreak = html.startsWith("<!--") ? [] : [{ type: "break" }];
        return [...lineBreak, ...(rest ? parse(rest) : [])];
      }
      walk(child);
      return [child];
    });
    };
    walk(tree);
  };
}

const isOrdered = (node: MdastNode) => node.type === "list" && Boolean(node.ordered);
const lastNumber = (list: MdastNode) => (list.start ?? 1) + (list.children?.length ?? 1) - 1;

// Markdown keeps only the first number of a list and counts on from there, so
// "7. günde ... 10. günde ..." would be shown as 7 and 8. The list is split
// where the written numbers do not follow each other. "1. 1. 1." still counts.
function splitByWrittenNumbers(list: MdastNode, source: string): MdastNode[] {
  const items = list.children ?? [];
  const numbers = items.map((item) =>
    Number(/^\d+/.exec(source.slice(item.position?.start.offset ?? 0))?.[0] ?? NaN),
  );
  if (numbers.some(Number.isNaN) || numbers.every((n) => n === numbers[0])) return [list];
  const lists: MdastNode[] = [];
  items.forEach((item, index) => {
    if (index > 0 && numbers[index] === numbers[index - 1] + 1) {
      lists.at(-1)!.children!.push(item);
    } else {
      lists.push({ ...list, start: numbers[index], children: [item] });
    }
  });
  return lists;
}

// The ordered list next to `index`, unless a heading starts another section.
function neighbour(nodes: MdastNode[], index: number, step: 1 | -1): MdastNode | undefined {
  for (let i = index + step; nodes[i] && nodes[i].type !== "heading"; i += step) {
    if (isOrdered(nodes[i])) return nodes[i];
  }
}

// "2. trimesterde ..." is a sentence, although Markdown reads a list with the
// item number 2. A single item is a list only as a step of a longer one; a step
// does not start with a small letter.
function asSentence(nodes: MdastNode[], index: number): MdastNode {
  const list = nodes[index];
  if (!isOrdered(list) || list.children?.length !== 1) return list;
  const [paragraph, ...rest] = list.children[0].children ?? [];
  if (paragraph?.type !== "paragraph" || rest.length > 0) return list;
  const number = list.start ?? 1;
  const before = neighbour(nodes, index, -1);
  const after = neighbour(nodes, index, 1);
  const isStep =
    (before && lastNumber(before) === number - 1) || (after && (after.start ?? 1) === number + 1);
  if (isStep && !/^\p{Ll}/u.test(paragraph.children?.[0]?.value ?? "")) return list;
  return {
    ...paragraph,
    children: [{ type: "text", value: `${number}. ` }, ...(paragraph.children ?? [])],
  };
}

function keepWrittenNumbers(tree: MdastNode, source: string) {
  if (!tree.children) return;
  for (const child of tree.children) keepWrittenNumbers(child, source);
  const nodes = tree.children.flatMap((child) =>
    isOrdered(child) ? splitByWrittenNumbers(child, source) : [child],
  );
  // Inside a list item the sentence would run into the line before it.
  tree.children =
    tree.type === "listItem" ? nodes : nodes.map((_, index) => asSentence(nodes, index));
}

const writtenNumbers = () => (tree: MdastNode, file: { value: unknown }) =>
  keepWrittenNumbers(tree, String(file.value));

// A paragraph pasted with a first-line indent is not a code block; ``` still is.
function noIndentedCode(this: { data: () => object }) {
  const data = this.data() as { micromarkExtensions?: object[] };
  (data.micromarkExtensions ??= []).push({ disable: { null: ["codeIndented"] } });
}

// Only ~~text~~ is struck through: "1~2 kez, 3~4 hafta" are ranges.
export const contentRemarkPlugins: MarkdownProps["remarkPlugins"] = [
  [remarkGfm, { singleTilde: false }],
  noIndentedCode,
  writtenNumbers,
  plainHtml,
];

export const contentRehypeOptions = {
  footnoteLabel: "Dipnotlar",
  footnoteBackLabel: (index: number) => `Metindeki ${index + 1}. dipnota dön`,
} satisfies MarkdownProps["remarkRehypeOptions"];
