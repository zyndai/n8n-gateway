// Page-level building blocks (DESIGN_SYSTEM §4.2): header with the gradient line, cards, empty states, the AI buttons.
import Link from 'next/link';
import * as React from 'react';
import { Sparkles, type LucideIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { copy } from '@/lib/copy';
import { cn } from '@/lib/utils';
import { Star4 } from './icons/star4';

/** The faint square grid behind the top of a page, fading into the canvas. Put it first inside a `relative` parent. */
export function FaintGrid({ className }: { className?: string }) {
  return <div aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 -z-0 h-[440px] bg-faint-grid', className)} />;
}

export function HeroGradientText({ children, as: Tag = 'p', className }: { children: React.ReactNode; as?: 'p' | 'h1' | 'h2' | 'span'; className?: string }) {
  return <Tag className={cn('text-hero hero-gradient-text', className)}>{children}</Tag>;
}

export interface HeaderAction {
  label: string;
  href?: string;
  onClick?: () => void;
  /** The one gradient "AI" action; the others are white pills with a gradient outline. */
  primary?: boolean;
  icon?: LucideIcon;
}

/** Date, greeting, the gradient line and the action pills (which wrap under the line on narrower screens). */
export function PageHeader({ date, greeting, hero, actions = [] }: { date?: string; greeting: string; hero?: string; actions?: HeaderAction[] }) {
  return (
    <header className="relative flex flex-col gap-1">
      {date ? <p className="text-small font-medium text-muted-foreground">{date}</p> : null}
      <h1 className="text-display">{greeting}</h1>
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        {hero ? <HeroGradientText>{hero}</HeroGradientText> : <span />}
        {actions.length ? (
          <div className="flex flex-wrap gap-2.5">
            {actions.map((a) => (
              <HeaderPill key={a.label} action={a} />
            ))}
          </div>
        ) : null}
      </div>
    </header>
  );
}

function HeaderPill({ action }: { action: HeaderAction }) {
  const Icon = action.icon ?? (action.primary ? Sparkles : undefined);
  const content = (
    <>
      {Icon ? <Icon className="size-4" aria-hidden /> : null}
      {action.label}
    </>
  );
  const variant = action.primary ? 'gradient' : 'outline-gradient';
  return action.href ? (
    <Button asChild variant={variant}>
      <Link href={action.href}>{content}</Link>
    </Button>
  ) : (
    <Button variant={variant} onClick={action.onClick}>
      {content}
    </Button>
  );
}

/** A white card with a purple icon, a title and optional controls on the right. */
export function SectionCard({
  icon: Icon,
  title,
  actions,
  children,
  id,
  className,
  bodyClassName,
}: {
  icon: LucideIcon;
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
}) {
  const headingId = React.useId();
  return (
    <section id={id} aria-labelledby={headingId} className={cn('rounded-card border border-border bg-card shadow-hairline', className)}>
      <div className="flex items-center gap-2.5 px-6 pt-5 pb-3">
        <Icon className="size-5 text-primary" aria-hidden />
        <h2 id={headingId} className="flex-1 text-title">
          {title}
        </h2>
        {actions ? <div className="flex items-center gap-1 text-muted-foreground">{actions}</div> : null}
      </div>
      <div className={cn('px-6 pb-5', bodyClassName)}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, body, children, className }: { icon?: LucideIcon; title: string; body?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-2 rounded-lg border border-dashed border-border px-6 py-8 text-center', className)}>
      {Icon ? (
        <span className="mb-1 inline-flex size-11 items-center justify-center rounded-full bg-lavender-soft text-primary">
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
      <Sparkles aria-hidden />
      {label}
    </Badge>
  );
}

/** The gradient "AI" pill, e.g. Ask an assistant. */
export function GradientAIButton({ href, onClick, children, size }: { href?: string; onClick?: () => void; children: React.ReactNode; size?: 'sm' | 'default' | 'lg' }) {
  const content = (
    <>
      <Sparkles className="size-4" aria-hidden />
      {children}
    </>
  );
  return href ? (
    <Button asChild variant="gradient" size={size}>
      <Link href={href}>{content}</Link>
    </Button>
  ) : (
    <Button variant="gradient" size={size} onClick={onClick}>
      {content}
    </Button>
  );
}

/** The round AI button fixed at the lower right of the main area. */
export function FloatingAIButton({ href, label = copy.ds.floatingAsk }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="fixed right-6 bottom-6 z-20 inline-flex size-14 items-center justify-center rounded-full bg-brand-gradient text-white glow-ai transition-transform duration-150 ease-out-soft outline-none hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none motion-reduce:hover:scale-100"
    >
      <Star4 className="size-6 text-white/90" />
    </Link>
  );
}

/** The round assistant avatar: gradient, four-point star, soft glow. */
export function AssistantAvatar({ className, size = 'md' }: { className?: string; size?: 'sm' | 'md' }) {
  return (
    <span aria-hidden className={cn('inline-flex shrink-0 items-center justify-center rounded-full bg-brand-gradient text-white glow-ai', size === 'md' ? 'size-9' : 'size-7', className)}>
      <Star4 className={size === 'md' ? 'size-4' : 'size-3.5'} />
    </span>
  );
}
