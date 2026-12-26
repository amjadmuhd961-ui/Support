import React from 'react';

function isSafeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  const tokenRegex =
    /(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<]+|\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    const mdLink = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
    if (mdLink && isSafeUrl(mdLink[2])) {
      return (
        <a
          key={idx}
          href={mdLink[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 font-medium break-words"
        >
          {mdLink[1]}
        </a>
      );
    }

    if (/^https?:\/\//.test(part) && isSafeUrl(part)) {
      const cleaned = part.replace(/[.,!?;:)]+$/, '');
      const trailing = part.slice(cleaned.length);
      return (
        <React.Fragment key={idx}>
          <a
            href={cleaned}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700 dark:hover:text-blue-300 font-medium break-all"
          >
            {cleaned}
          </a>
          {trailing}
        </React.Fragment>
      );
    }

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-zinc-950 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="font-mono text-[0.85em] px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

type ParsedBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'ordered'; items: string[] }
  | { type: 'bulleted'; items: string[] }
  | { type: 'code'; text: string }
  | { type: 'paragraph'; text: string };

function parseMarkdownBlocks(content: string): ParsedBlock[] {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const blocks: ParsedBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'code', text: codeLines.join('\n') });
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3;
      blocks.push({ type: 'heading', level, text: headingMatch[2].trim() });
      i++;
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (/^\d+\.\s+/.test(t)) {
          items.push(t.replace(/^\d+\.\s+/, ''));
          i++;
        } else if (!t && i + 1 < lines.length && /^\d+\.\s+/.test(lines[i + 1].trim())) {
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: 'ordered', items });
      continue;
    }

    // Bulleted list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (/^[-*•]\s+/.test(t)) {
          items.push(t.replace(/^[-*•]\s+/, ''));
          i++;
        } else if (!t && i + 1 < lines.length && /^[-*•]\s+/.test(lines[i + 1].trim())) {
          i++;
        } else {
          break;
        }
      }
      blocks.push({ type: 'bulleted', items });
      continue;
    }

    // Paragraph (collect consecutive plain lines until blank line, heading, list, or code fence)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const t = lines[i].trim();
      if (
        !t ||
        t.startsWith('```') ||
        /^(#{1,3})\s+/.test(t) ||
        /^\d+\.\s+/.test(t) ||
        /^[-*•]\s+/.test(t)
      ) {
        break;
      }
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return blocks;
}

export function MarkdownRenderer({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-3.5 text-[15px] sm:text-[15.5px] leading-[1.68] text-zinc-800 dark:text-zinc-200">
      {blocks.map((block, idx) => {
        if (block.type === 'heading') {
          const sizeClass =
            block.level === 1
              ? 'text-base sm:text-lg font-bold'
              : block.level === 2
                ? 'text-[15.5px] sm:text-base font-bold'
                : 'text-[15px] font-semibold';
          return (
            <h3
              key={idx}
              className={`${sizeClass} text-zinc-950 dark:text-white pt-1 tracking-tight`}
            >
              {renderInline(block.text)}
            </h3>
          );
        }

        if (block.type === 'ordered') {
          return (
            <ol key={idx} className="list-decimal pl-5 space-y-2 my-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="pl-1.5 leading-[1.65]">
                  {renderInline(item)}
                </li>
              ))}
            </ol>
          );
        }

        if (block.type === 'bulleted') {
          return (
            <ul key={idx} className="list-disc pl-5 space-y-2 my-1">
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="pl-1.5 leading-[1.65]">
                  {renderInline(item)}
                </li>
              ))}
            </ul>
          );
        }

        if (block.type === 'code') {
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl bg-zinc-900 dark:bg-zinc-950 text-zinc-100 p-3.5 text-xs font-mono leading-relaxed border border-zinc-800"
            >
              <code>{block.text}</code>
            </pre>
          );
        }

        return (
          <p key={idx} className="leading-[1.68]">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
}
