"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Lightbulb } from "lucide-react";

interface ChatMarkdownProps {
  content: string;
  variant?: "user" | "assistant";
}

function isSafeHref(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Parse inline Markdown tokens: [label](url), **bold**, `code`, *italic*
 */
function renderInlineTokens(text: string, isUser: boolean): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `tok-${keyIdx++}`;

    if (token.startsWith("[")) {
      const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      if (linkMatch) {
        const [, label, rawHref] = linkMatch;
        const href = rawHref.trim();
        if (isSafeHref(href)) {
          const linkClass = isUser
            ? "inline-flex items-center gap-0.5 font-semibold underline underline-offset-2 text-white hover:text-blue-100"
            : "inline-flex items-center gap-0.5 font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 underline decoration-emerald-500/40 underline-offset-2 transition-colors";

          if (href.startsWith("/")) {
            nodes.push(
              <Link key={key} href={href} className={linkClass}>
                <span>{label}</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              </Link>
            );
          } else {
            nodes.push(
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClass}
              >
                <span>{label}</span>
                <ArrowUpRight className="w-3 h-3 shrink-0" />
              </a>
            );
          }
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong
          key={key}
          className={
            isUser
              ? "font-semibold text-white"
              : "font-semibold text-slate-900 dark:text-white"
          }
        >
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code
          key={key}
          className={
            isUser
              ? "px-1.5 py-0.5 rounded bg-white/20 text-white text-[12px] font-medium"
              : "px-1.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[12px] font-medium"
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em
          key={key}
          className={
            isUser
              ? "italic text-blue-50"
              : "italic text-slate-600 dark:text-slate-300"
          }
        >
          {token.slice(1, -1)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export default function ChatMarkdown({ content, variant = "assistant" }: ChatMarkdownProps) {
  const isUser = variant === "user";
  const rawLines = (content || "").replace(/\r\n/g, "\n").split("\n");
  const blocks: React.ReactNode[] = [];

  let i = 0;
  let blockKey = 0;

  while (i < rawLines.length) {
    const line = rawLines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^-{3,}$|^\*{3,}$/.test(trimmed)) {
      blocks.push(
        <hr
          key={`hr-${blockKey++}`}
          className={
            isUser
              ? "my-2 border-white/25"
              : "my-2.5 border-slate-200/80 dark:border-slate-700/80"
          }
        />
      );
      i += 1;
      continue;
    }

    // Headings (#, ##, ###)
    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const titleText = headingMatch[2];
      const headingStyle =
        level === 1
          ? "text-[14.5px] font-bold mt-2 mb-1"
          : level === 2
          ? "text-[13.5px] font-bold mt-2 mb-1"
          : "text-[13px] font-semibold mt-1.5 mb-0.5 flex items-center gap-1.5";
      blocks.push(
        <div
          key={`hd-${blockKey++}`}
          className={`${headingStyle} ${
            isUser ? "text-white" : "text-slate-900 dark:text-white"
          }`}
        >
          {level === 3 && !isUser && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          )}
          <span>{renderInlineTokens(titleText, isUser)}</span>
        </div>
      );
      i += 1;
      continue;
    }

    // Tip / Callout line starting with 💡 or >
    if (trimmed.startsWith(">") || trimmed.startsWith("💡")) {
      const calloutText = trimmed.startsWith(">")
        ? trimmed.replace(/^>\s*/, "")
        : trimmed.replace(/^💡\s*/, "");
      blocks.push(
        <div
          key={`tip-${blockKey++}`}
          className={
            isUser
              ? "my-1.5 px-2.5 py-2 rounded-lg bg-white/15 text-[12.5px] leading-relaxed"
              : "my-1.5 px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-950/35 border border-amber-200/70 dark:border-amber-800/50 text-[12.5px] text-amber-900 dark:text-amber-200 flex items-start gap-2 leading-relaxed"
          }
        >
          {!isUser && (
            <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0">{renderInlineTokens(calloutText, isUser)}</div>
        </div>
      );
      i += 1;
      continue;
    }

    // Bullet list (- , * , • )
    if (/^[-*•]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < rawLines.length && /^[-*•]\s+/.test(rawLines[i].trim())) {
        listItems.push(rawLines[i].trim().replace(/^[-*•]\s+/, ""));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${blockKey++}`} className="my-1 space-y-1.5">
          {listItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[13px] leading-relaxed">
              <span
                className={`w-1.5 h-1.5 rounded-full mt-[7px] shrink-0 ${
                  isUser ? "bg-white/80" : "bg-emerald-500 dark:bg-emerald-400"
                }`}
              />
              <span className="min-w-0 flex-1">{renderInlineTokens(item, isUser)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Numbered list (1. , 2. ...)
    if (/^\d+\.\s+/.test(trimmed)) {
      const orderedItems: { num: string; text: string }[] = [];
      while (i < rawLines.length) {
        const m = /^(\d+)\.\s+(.+)$/.exec(rawLines[i].trim());
        if (!m) break;
        orderedItems.push({ num: m[1], text: m[2] });
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${blockKey++}`} className="my-1 space-y-1.5">
          {orderedItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 text-[13px] leading-relaxed">
              <span
                className={`inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[10.5px] font-bold mt-0.5 shrink-0 ${
                  isUser
                    ? "bg-white/20 text-white"
                    : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {item.num}
              </span>
              <span className="min-w-0 flex-1">{renderInlineTokens(item.text, isUser)}</span>
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Standard paragraph (collect consecutive plain lines)
    const paraLines: string[] = [];
    while (i < rawLines.length) {
      const cur = rawLines[i].trim();
      if (
        !cur ||
        /^-{3,}$|^\*{3,}$/.test(cur) ||
        /^(#{1,3})\s+/.test(cur) ||
        cur.startsWith(">") ||
        cur.startsWith("💡") ||
        /^[-*•]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }

    blocks.push(
      <p key={`p-${blockKey++}`} className="text-[13.5px] leading-relaxed">
        {paraLines.map((pLine, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInlineTokens(pLine, isUser)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return <div className="space-y-1.5 break-words">{blocks}</div>;
}

