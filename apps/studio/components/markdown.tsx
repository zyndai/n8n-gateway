// Draws parsed markdown (lib/markdown.ts) as React elements. No HTML from an answer reaches the page.
import * as React from 'react';
import { parseMarkdown, type Block, type Inline } from '@/lib/markdown';
import { cn } from '@/lib/utils';

function Inlines({ items }: { items: Inline[] }) {
  return (
    <>
      {items.map((n, i) => {
        switch (n.t) {
          case 'text':
            return <React.Fragment key={i}>{n.v}</React.Fragment>;
          case 'strong':
            return (
              <strong key={i} className="font-semibold">
                <Inlines items={n.c} />
              </strong>
            );
          case 'em':
            return (
              <em key={i}>
                <Inlines items={n.c} />
              </em>
            );
          case 'code':
            return (
              <code key={i} className="rounded bg-muted px-1 py-0.5 font-mono text-small">
                {n.v}
              </code>
            );
          case 'link':
            return (
              <a key={i} href={n.href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                <Inlines items={n.c} />
              </a>
            );
        }
      })}
    </>
  );
}

function BlockView({ b }: { b: Block }) {
  switch (b.t) {
    case 'p':
      return (
        <p>
          <Inlines items={b.c} />
        </p>
      );
    case 'h':
      return (
        <p className={cn('font-semibold', b.level === 1 ? 'text-title' : 'text-body')} role="heading" aria-level={b.level + 2}>
          <Inlines items={b.c} />
        </p>
      );
    case 'ul':
    case 'ol': {
      const List = b.t;
      return (
        <List className={cn('flex flex-col gap-1 pl-5', b.t === 'ul' ? 'list-disc' : 'list-decimal')}>
          {b.items.map((it, i) => (
            <li key={i}>
              <Inlines items={it} />
            </li>
          ))}
        </List>
      );
    }
    case 'code':
      return <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-small">{b.v}</pre>;
    case 'hr':
      return <hr className="border-border" />;
  }
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const blocks = React.useMemo(() => parseMarkdown(text), [text]);
  return (
    <div className={cn('flex flex-col gap-3 break-words', className)}>
      {blocks.map((b, i) => (
        <BlockView key={i} b={b} />
      ))}
    </div>
  );
}
