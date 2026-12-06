import React from 'react';

// Minimal safe markdown renderer for news bodies.
// Supports: #/##/### headings, **bold**, *italic*, -/* bullets, 1. numbered
// lists, [text](https://url) links (http/https/mailto only), paragraphs.
// Raw HTML is never rendered — everything is escaped by React text nodes.

const SAFE_URL = /^(https?:\/\/|mailto:)/i;

function inline(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Tokenize **bold**, *italic*, [label](url) in one pass.
  const re = /(\*\*[^*]+\*\*|\*[^*\n]+\*|\[[^\]\n]+\]\([^)\s]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${keyPrefix}-${i++}`;
    if (tok.startsWith('**')) {
      nodes.push(<strong key={key}>{tok.slice(2, -2)}</strong>);
    } else if (tok.startsWith('*')) {
      nodes.push(<em key={key}>{tok.slice(1, -1)}</em>);
    } else {
      const lm = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(tok);
      if (lm && SAFE_URL.test(lm[2])) {
        nodes.push(<a key={key} href={lm[2]} target="_blank" rel="noopener noreferrer">{lm[1]}</a>);
      } else {
        nodes.push(tok); // unsafe link → show literal text
      }
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

export function renderMarkdown(src: string): React.ReactNode[] {
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  const out: React.ReactNode[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let key = 0;

  const flushPara = () => {
    if (para.length) {
      out.push(<p key={key++}>{inline(para.join(' '), `p${key}`)}</p>);
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      const items = list.items.map((it, i) => <li key={i}>{inline(it, `li${key}-${i}`)}</li>);
      out.push(list.ordered
        ? <ol key={key++}>{items}</ol>
        : <ul key={key++}>{items}</ul>);
      list = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const trimmed = line.trim();

    const h = /^(#{1,3})\s+(.*)$/.exec(trimmed);
    const ul = /^[-*•]\s+(.*)$/.exec(trimmed);
    const ol = /^\d+[.)]\s+(.*)$/.exec(trimmed);

    if (!trimmed) { flushPara(); flushList(); continue; }
    if (h) {
      flushPara(); flushList();
      const level = h[1].length;
      const Tag = (level === 1 ? 'h2' : level === 2 ? 'h3' : 'h4') as 'h2' | 'h3' | 'h4';
      out.push(<Tag key={key++} className="md-h">{inline(h[2], `h${key}`)}</Tag>);
      continue;
    }
    if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      const text = (ul ?? ol)![1];
      if (list && list.ordered !== ordered) flushList();
      if (!list) list = { ordered, items: [] };
      list.items.push(text);
      continue;
    }
    flushList();
    para.push(trimmed);
  }
  flushPara();
  flushList();
  return out;
}

/** Plain-text excerpt for cards — markdown syntax stripped. */
export function markdownExcerpt(src: string, max = 180): string {
  const text = src
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}
