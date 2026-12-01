// A small, safe markdown reader for answers (C4): headings, paragraphs, lists, code, bold, emphasis, inline code and
// http(s)/mailto links. It makes a tree of plain data and the screen draws it with React elements, so no HTML from an
// answer is ever put on the page. Anything it does not know is left as plain text.

export type Inline = { t: 'text'; v: string } | { t: 'strong'; c: Inline[] } | { t: 'em'; c: Inline[] } | { t: 'code'; v: string } | { t: 'link'; href: string; c: Inline[] };

export type Block = { t: 'p'; c: Inline[] } | { t: 'h'; level: 1 | 2 | 3; c: Inline[] } | { t: 'ul' | 'ol'; items: Inline[][] } | { t: 'code'; v: string } | { t: 'hr' };

const TOKEN = /(\*\*[^*]+?\*\*|__[^_]+?__|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^\s)]+\)|\*[^*\s][^*\n]*?\*|(?<![A-Za-z0-9])_[^_\s][^_\n]*?_(?![A-Za-z0-9]))/;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let rest = text;
  while (rest.length) {
    const m = TOKEN.exec(rest);
    if (!m) {
      out.push({ t: 'text', v: rest });
      break;
    }
    if (m.index > 0) out.push({ t: 'text', v: rest.slice(0, m.index) });
    const tok = m[0];
    if (tok.startsWith('**') || tok.startsWith('__')) out.push({ t: 'strong', c: parseInline(tok.slice(2, -2)) });
    else if (tok.startsWith('`')) out.push({ t: 'code', v: tok.slice(1, -1) });
    else if (tok.startsWith('[')) {
      const close = tok.lastIndexOf('](');
      out.push({ t: 'link', href: tok.slice(close + 2, -1), c: parseInline(tok.slice(1, close)) });
    } else out.push({ t: 'em', c: parseInline(tok.slice(1, -1)) });
    rest = rest.slice(m.index + tok.length);
  }
  return out;
}

const BULLET = /^\s{0,3}[-*•]\s+(.*)$/;
const ORDERED = /^\s{0,3}\d+[.)]\s+(.*)$/;
const HEADING = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE = /^\s{0,3}([-*_])(\s*\1){2,}\s*$/;

export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] as string;
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.trim().startsWith('```')) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !(lines[i] as string).trim().startsWith('```')) body.push(lines[i++] as string);
      i++;
      blocks.push({ t: 'code', v: body.join('\n') });
      continue;
    }
    if (RULE.test(line) && !BULLET.test(line)) {
      blocks.push({ t: 'hr' });
      i++;
      continue;
    }
    const h = HEADING.exec(line);
    if (h) {
      blocks.push({ t: 'h', level: Math.min(h[1]!.length, 3) as 1 | 2 | 3, c: parseInline(h[2] as string) });
      i++;
      continue;
    }
    const kind = BULLET.test(line) ? 'ul' : ORDERED.test(line) ? 'ol' : null;
    if (kind) {
      const re = kind === 'ul' ? BULLET : ORDERED;
      const items: Inline[][] = [];
      while (i < lines.length && re.test(lines[i] as string)) {
        let item = (re.exec(lines[i] as string) as RegExpExecArray)[1] as string;
        i++;
        // A line that continues the item (indented, not a new bullet).
        while (i < lines.length && (lines[i] as string).trim() && /^\s{2,}\S/.test(lines[i] as string) && !BULLET.test(lines[i] as string) && !ORDERED.test(lines[i] as string)) item += ` ${(lines[i++] as string).trim()}`;
        items.push(parseInline(item));
      }
      blocks.push({ t: kind, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && (lines[i] as string).trim() && !HEADING.test(lines[i] as string) && !BULLET.test(lines[i] as string) && !ORDERED.test(lines[i] as string) && !(lines[i] as string).trim().startsWith('```')) para.push((lines[i++] as string).trim());
    blocks.push({ t: 'p', c: parseInline(para.join(' ')) });
  }
  return blocks;
}

/** True when the text uses any markup worth drawing; plain sentences are left to the ordinary text view. */
export function hasMarkdown(text: string): boolean {
  return /(^|\n)\s{0,3}(#{1,6}\s|[-*•]\s|\d+[.)]\s|```)|\*\*[^*]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\((https?:\/\/|mailto:)/.test(text);
}
