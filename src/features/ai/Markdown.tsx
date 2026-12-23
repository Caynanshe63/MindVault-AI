import type { ReactNode } from "react";

type Props = {
  text: string;
  /** Turns `[n]` citations into buttons; omit to render them as plain text. */
  onCite?: (index: number) => void;
  citable?: Set<number>;
};

/** Inline formatting: `code`, **bold**, *italic*, and [n] citations. */
function inline(text: string, keyBase: string, props: Props): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\d{1,2}\])/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const token = match[0];
    const at = match.index;
    if (at > last) nodes.push(text.slice(last, at));
    const key = `${keyBase}-${at}`;
    if (token.startsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[0.85em] text-violet-200">
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith("**")) {
      nodes.push(<strong key={key} className="font-semibold text-white">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("[")) {
      const n = Number(token.slice(1, -1));
      nodes.push(
        props.onCite && props.citable?.has(n) ? (
          <button
            key={key}
            type="button"
            onClick={() => props.onCite?.(n)}
            className="mx-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-violet-500/20 px-1 align-text-top text-[11px] font-semibold text-violet-200 hover:bg-violet-500/40"
            aria-label={`Source ${n}`}
          >
            {n}
          </button>
        ) : (
          token
        ),
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    last = at + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/**
 * A deliberately small Markdown renderer for AI answers. It builds React elements
 * (never raw HTML), so model output cannot inject markup or scripts.
 */
export function Markdown(props: Props) {
  const lines = props.text.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    const key = `b${i}`;

    if (line.trim() === "") {
      i++;
    } else if (line.trimStart().startsWith("```")) {
      const code: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trimStart().startsWith("```")) code.push(lines[i++]!);
      i++; // closing fence
      blocks.push(
        <pre key={key} className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs leading-5 text-slate-200">
          {code.join("\n")}
        </pre>,
      );
    } else if (/^#{1,4}\s/.test(line)) {
      const content = line.replace(/^#{1,4}\s+/, "");
      blocks.push(
        <p key={key} className="pt-1 font-semibold text-white">
          {inline(content, key, props)}
        </p>,
      );
      i++;
    } else if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={key} className={`space-y-1 pl-5 ${ordered ? "list-decimal" : "list-disc"} marker:text-slate-500`}>
          {items.map((item, j) => (
            <li key={j}>{inline(item, `${key}-${j}`, props)}</li>
          ))}
        </List>,
      );
    } else {
      const paragraph: string[] = [];
      while (
        i < lines.length &&
        lines[i]!.trim() !== "" &&
        !/^\s*([-*•]|\d+[.)])\s+/.test(lines[i]!) &&
        !/^#{1,4}\s/.test(lines[i]!) &&
        !lines[i]!.trimStart().startsWith("```")
      ) {
        paragraph.push(lines[i++]!);
      }
      blocks.push(<p key={key}>{inline(paragraph.join(" "), key, props)}</p>);
    }
  }

  return <div className="space-y-3 text-sm leading-6 text-slate-200">{blocks}</div>;
}
