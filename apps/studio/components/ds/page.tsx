// Page-level building blocks (DESIGN_SYSTEM §4.2, restyle): cards, empty states, the assistant mark.
import * as React from 'react';
import { type IconComponent } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';

/** A page title in the serif face (Instrument Serif), used for the Home headline and the /chat empty state. */
export function SerifTitle({ children, as: Tag = 'h1', className }: { children: React.ReactNode; as?: 'p' | 'h1' | 'h2' | 'span'; className?: string }) {
  return <Tag className={cn('font-serif text-[2.5rem] leading-[1.1] font-normal tracking-tight sm:text-[3rem]', className)}>{children}</Tag>;
}

/** A flat card with a muted icon, a title and optional controls on the right. */
export function SectionCard({
  icon: Icon,
  title,
  actions,
  children,
  id,
  className,
  bodyClassName,
}: {
  icon: IconComponent;
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
}) {
  const headingId = React.useId();
  return (
    <section id={id} aria-labelledby={headingId} className={cn('rounded-card border border-border bg-card', className)}>
      <div className="flex items-center gap-2.5 px-5 pt-4 pb-3">
        <Icon className="size-[18px] text-muted-foreground" aria-hidden />
        <h2 id={headingId} className="flex-1 text-title">
          {title}
        </h2>
        {actions ? <div className="flex items-center gap-1 text-muted-foreground">{actions}</div> : null}
      </div>
      <div className={cn('px-5 pb-4', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, body, children, className }: { icon?: IconComponent; title: string; body?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-2 rounded-card border border-dashed border-border px-6 py-8 text-center', className)}>
      {Icon ? (
        <span className="mb-1 inline-flex size-10 items-center justify-center rounded-lg bg-track text-muted-foreground">
          <Icon className="size-5" aria-hidden />
        </span>
      ) : null}
      <p className="text-[0.9375rem] font-semibold">{title}</p>
      {body ? <p className="max-w-sm text-small text-muted-foreground">{body}</p> : null}
      {children ? <div className="mt-2 flex flex-wrap justify-center gap-2">{children}</div> : null}
    </div>
  );
}

/** Marks a sample. Every sample surface carries one (PRD §6). */
export function SampleBadge({ label = copy.ds.sample, className }: { label?: string; className?: string }) {
  return (
    <Badge variant="sample" className={className}>
      {label}
    </Badge>
  );
}

/** The assistant's mark in a conversation: a small violet orb ring (the one "AI" flourish). */
export function AssistantAvatar({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' }) {
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-full border border-border bg-surface', size === 'md' ? 'size-9' : 'size-7', className)}>
      <span className={cn('rounded-full bg-violet', size === 'md' ? 'size-3' : 'size-2.5')} />
    </span>
  );
}
