import React from 'react';

// Renders legal markdown-lite safely: all output is React text nodes —
// no dangerouslySetInnerHTML, so no XSS. Supported syntax:
//   "# " / "## " headings, "- " bullets, "1." numbered, "**bold**", blank lines.

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  // Split on **bold** segments.
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith('**') && p.endsWith('**')
      ? <strong key={`${keyPrefix}-b${i}`}>{p.slice(2, -2)}</strong>
      : <React.Fragment key={`${keyPrefix}-t${i}`}>{p}</React.Fragment>,
  );
}

export function LegalText({ text }: { text: string }) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const out: React.ReactNode[] = [];
  let list: string[] = [];
  let para: string[] = [];

  const flushPara = (key: string) => {
    if (para.length) {
      out.push(<p key={key} style={{ whiteSpace: 'pre-wrap' }}>{renderInline(para.join(' '), key)}</p>);
      para = [];
    }
  };
  const flushList = (key: string) => {
    if (list.length) {
      out.push(<ul key={key} style={{ paddingLeft: '1.4rem' }}>{list.map((li, i) => <li key={i}>{renderInline(li, `${key}-${i}`)}</li>)}</ul>);
      list = [];
    }
  };
  const flush = (key: string) => { flushList(key + 'l'); flushPara(key + 'p'); };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    const key = `l${idx}`;
    if (!line) { flush(key); return; }
    if (line.startsWith('### ')) { flush(key); out.push(<h4 key={key} style={{ marginTop: '1.1rem' }}>{renderInline(line.slice(4), key)}</h4>); return; }
    if (line.startsWith('## ')) { flush(key); out.push(<h3 key={key} style={{ marginTop: '1.4rem' }}>{renderInline(line.slice(3), key)}</h3>); return; }
    if (line.startsWith('# ')) { flush(key); out.push(<h2 key={key} style={{ marginTop: '1.2rem' }}>{renderInline(line.slice(2), key)}</h2>); return; }
    if (line.startsWith('- ')) { flushPara(key + 'p'); list.push(line.slice(2)); return; }
    // "1." style numbered lines become ordered items.
    if (/^\d+\.\s/.test(line)) {
      flushPara(key + 'p');
      list.push(line.replace(/^\d+\.\s*/, ''));
      return;
    }
    flushList(key + 'l');
    para.push(line);
  });
  flush('end');
  return <div className="legal-body">{out}</div>;
}
