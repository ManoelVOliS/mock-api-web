"use client";

import React from "react";

interface JsonHighlightProps {
  code: string;
}

const TOKEN_REGEX =
  /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g;

export default function JsonHighlight({ code }: JsonHighlightProps) {
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  const regex = new RegExp(TOKEN_REGEX.source, "g");
  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={key++} className="text-zinc-500">
          {code.slice(lastIndex, match.index)}
        </span>
      );
    }

    const token = match[0];
    let className = "text-zinc-200";

    if (token.startsWith('"')) {
      if (token.endsWith(":")) {
        className = "text-sky-300";
      } else {
        className = "text-emerald-300";
      }
    } else if (token === "true" || token === "false") {
      className = "text-amber-300";
    } else if (token === "null") {
      className = "text-rose-300";
    } else {
      className = "text-violet-300";
    }

    parts.push(
      <span key={key++} className={className}>
        {token}
      </span>
    );

    lastIndex = regex.lastIndex;
  }

  if (lastIndex < code.length) {
    parts.push(
      <span key={key++} className="text-zinc-500">
        {code.slice(lastIndex)}
      </span>
    );
  }

  return (
    <pre className="text-[12px] leading-5 font-mono whitespace-pre-wrap break-words">
      {parts}
    </pre>
  );
}
