import type { ReactNode } from "react";

// The one helper that turns the approved copy's inline markdown ([label](href)
// and **bold**) into elements. Every page renders its body copy through this,
// so a link or an emphasis in content/*.json lands on the page the same way
// everywhere, and raw prose is never dropped into JSX as a bare string child.

const TOKEN = /(\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\))/g;

/** Render one paragraph of copy: links and bold only, everything else as text. */
export function renderInline(text: string): ReactNode {
  const parts = text.split(TOKEN).filter((p) => p !== "");
  if (parts.length === 1 && !TOKEN.test(parts[0])) return parts[0];
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (link) {
      const [, label, href] = link;
      const external = /^https?:\/\//.test(href);
      return external ? (
        <a key={i} href={href} rel="noopener noreferrer" target="_blank">
          {label}
        </a>
      ) : (
        <a key={i} href={href}>
          {label}
        </a>
      );
    }
    return part;
  });
}

/** Render a body of copy: paragraphs and lines that begin with "- " as a list. */
export function renderCopy(text: string): ReactNode {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return blocks.map((block, i) => {
    const lines = block.split("\n").map((l) => l.trim());
    if (lines.every((l) => /^[-•]\s+/.test(l))) {
      return (
        <ul key={i}>
          {lines.map((l, j) => (
            <li key={j}>{renderInline(l.replace(/^[-•]\s+/, ""))}</li>
          ))}
        </ul>
      );
    }
    return <p key={i}>{lines.map((l, j) => (j ? [<br key={`br${j}`} />, renderInline(l)] : renderInline(l)))}</p>;
  });
}
