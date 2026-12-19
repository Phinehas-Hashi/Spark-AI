"use client";

import { Fragment, useState, type JSX, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function Inline({ text }: { text: string }) {
  const token = /(\*\*[^*]+\*\*|\*[^*]+\*|\`[^\`]+\`|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  return <>{text.split(token).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`")) return <code className="spark-md-inline-code" key={index}>{part.slice(1, -1)}</code>;
    const link = part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a>;
    return <Fragment key={index}>{part}</Fragment>;
  })}</>;
}

function CodeBlock({ code, language }: { code: string; language: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setCopied(true); window.setTimeout(() => setCopied(false), 1600); }
    catch { setCopied(false); }
  };
  return <div className="spark-md-code">
    <div className="spark-md-code-head"><span>{language || "CODE"}</span><button type="button" onClick={() => void copy()} aria-label="Copy code">{copied ? <Check size={13}/> : <Copy size={13}/>} {copied ? "Copied" : "Copy"}</button></div>
    <pre><code>{code}</code></pre>
  </div>;
}

export default function SparkMarkdown({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const fence = line.match(/^\s*```([\w-]*)\s*$/);
    if (fence) {
      const language = fence[1];
      const code: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i++]);
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={blocks.length} code={code.join("\n")} language={language}/>);
      continue;
    }
    if (i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const parseRow = (row: string) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());
      const headers = parseRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) rows.push(parseRow(lines[i++]));
      blocks.push(<div className="spark-md-table-wrap" key={blocks.length}><table className="spark-md-table"><thead><tr>{headers.map((cell, n) => <th key={n}><Inline text={cell}/></th>)}</tr></thead><tbody>{rows.map((row, r) => <tr key={r}>{headers.map((_, n) => <td key={n}><Inline text={row[n] || ""}/></td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) { const Tag = `h${heading[1].length}` as keyof JSX.IntrinsicElements; blocks.push(<Tag key={blocks.length}><Inline text={heading[2]}/></Tag>); i++; continue; }
    if (/^\s*>/.test(line)) { const quote: string[] = []; while (i < lines.length && /^\s*>/.test(lines[i])) quote.push(lines[i++].replace(/^\s*>\s?/, "")); blocks.push(<blockquote key={blocks.length}>{quote.map((q,n)=><p key={n}><Inline text={q}/></p>)}</blockquote>); continue; }
    if (/^\s*[-*+]\s+/.test(line)) { const items: string[]=[]; while(i<lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/,"")); blocks.push(<ul key={blocks.length}>{items.map((item,n)=><li key={n}><Inline text={item}/></li>)}</ul>); continue; }
    if (/^\s*\d+[.)]\s+/.test(line)) { const items: string[]=[]; while(i<lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/,"")); blocks.push(<ol key={blocks.length}>{items.map((item,n)=><li key={n}><Inline text={item}/></li>)}</ol>); continue; }
    const paragraph: string[] = [line]; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*>|\s*[-*+]\s+|\s*\d+[.)]\s+|\s*```)/.test(lines[i]) && !(i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1]))) paragraph.push(lines[i++]);
    blocks.push(<p key={blocks.length}><Inline text={paragraph.join(" ")}/></p>);
  }
  return <div className="spark-md">{blocks}</div>;
}
