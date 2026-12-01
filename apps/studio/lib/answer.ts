// The shape of an answer that judges something (C4): "Verdict: Clear / Hold / Stop" and one sentence, a finding on each
// line ending with its source in square brackets, and a "Why:" paragraph when sources disagree. Parsed here; when the shape
// is missing, the answer is drawn as ordinary markdown, so older assistants still read fine.
import type { SourceReceipt } from './contracts';

export type Verdict = 'clear' | 'hold' | 'stop';

export interface Finding {
  text: string;
  /** The source named in square brackets at the end of the line, if any. */
  source: string | null;
}

export interface ParsedAnswer {
  verdict: Verdict;
  /** The sentence after the verdict. May be empty. */
  sentence: string;
  findings: Finding[];
  /** The "Why:" paragraph, without its label. */
  why: string | null;
  /** Anything else in the answer, left as written (a draft update, for example). */
  rest: string;
}

const strip = (line: string) => line.replace(/[*_#>`]/g, '');
const VERDICT = /^\s*verdict\s*[:：]\s*(clear|hold|stop)\b[\s.,:;\-–—]*(.*)$/i;
const BULLET = /^\s{0,3}(?:[-*•]|\d+[.)])\s+(.*)$/;
const WHY = /^\s*why\s*[:：]\s*(.*)$/i;
const SOURCE = /\s*\[([^[\]]{1,60})\]\s*[.。]?\s*$/;

export function parseAnswer(text: string): ParsedAnswer | null {
  const lines = text.replace(/\r/g, '').split('\n');
  const first = lines.findIndex((l) => l.trim());
  if (first < 0) return null;
  const head = VERDICT.exec(strip(lines[first] as string));
  if (!head) return null;

  const findings: Finding[] = [];
  const whyLines: string[] = [];
  const restLines: string[] = [];
  let mode: 'body' | 'why' = 'body';
  let afterBullet = false;

  for (let i = first + 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (mode === 'why') {
      if (!line.trim()) {
        mode = 'body';
        afterBullet = false;
        continue;
      }
      whyLines.push(line.trim());
      continue;
    }
    if (!line.trim()) {
      afterBullet = false;
      if (restLines.length && restLines[restLines.length - 1] !== '') restLines.push('');
      continue;
    }
    const why = WHY.exec(strip(line));
    if (why && whyLines.length === 0) {
      mode = 'why';
      if (why[1]) whyLines.push(why[1].trim());
      continue;
    }
    const bullet = BULLET.exec(line);
    if (bullet && restLines.every((l) => l === '')) {
      findings.push(toFinding(bullet[1] as string));
      afterBullet = true;
      continue;
    }
    if (afterBullet && findings.length && /^\s+\S/.test(line)) {
      const last = findings[findings.length - 1] as Finding;
      findings[findings.length - 1] = toFinding(`${last.source ? `${last.text} [${last.source}]` : last.text} ${line.trim()}`);
      continue;
    }
    afterBullet = false;
    restLines.push(line);
  }

  return {
    verdict: (head[1] as string).toLowerCase() as Verdict,
    sentence: (head[2] as string).trim(),
    findings,
    why: whyLines.length ? whyLines.join(' ') : null,
    rest: restLines.join('\n').trim(),
  };
}

function toFinding(raw: string): Finding {
  const m = SOURCE.exec(raw);
  if (!m) return { text: raw.trim(), source: null };
  return { text: raw.slice(0, m.index).trim(), source: (m[1] as string).trim() };
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * The receipt that backs a source named in an answer, but only a verified one. A source with no verified receipt gets no
 * seal: a name in brackets is the assistant's word, not a check. A name can also be a helper (C13): it is sealed only when
 * Studio checked at least one source that helper returned, and every one it checked passed.
 */
export function sealFor(source: string | null, receipts: readonly SourceReceipt[] | undefined): SourceReceipt | null {
  if (!source || !receipts?.length) return null;
  const want = norm(source);
  const good = (r: SourceReceipt) => r.verified && r.freshness !== 'unverified';
  const own = receipts.find((r) => !r.via && norm(r.source) === want && good(r));
  if (own) return own;
  const viaHelper = receipts.filter((r) => r.via && norm(r.via) === want);
  return viaHelper.length > 0 && viaHelper.every(good) ? (viaHelper[0] as SourceReceipt) : null;
}
