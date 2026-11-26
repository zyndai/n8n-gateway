'use client';

// A segmented control: a grey track with a white raised pill that slides to the chosen segment (restyle R3).
// `tabs` is for switching views (Chat / Overview); `radios` is for choosing a value (7 / 30 / 90 days).
import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentOption<V extends string | number> {
  value: V;
  label: string;
  icon?: React.ReactNode;
  /** The id of the panel a `tabs` segment controls. */
  controls?: string;
}

export function SegmentedControl<V extends string | number>({
  label,
  options,
  value,
  onChange,
  kind = 'radios',
  className,
}: {
  label: string;
  options: readonly SegmentOption<V>[];
  value: V;
  onChange: (value: V) => void;
  kind?: 'tabs' | 'radios';
  className?: string;
}) {
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const tabs = kind === 'tabs';

  const move = (to: number) => {
    const next = options[(to + options.length) % options.length];
    if (!next) return;
    onChange(next.value);
    refs.current[(to + options.length) % options.length]?.focus();
  };

  return (
    <div
      role={tabs ? 'tablist' : 'radiogroup'}
      aria-label={label}
      className={cn('relative inline-grid auto-cols-fr grid-flow-col rounded-lg bg-track p-[3px]', className)}
    >
      <span
        aria-hidden
        className="absolute top-[3px] bottom-[3px] left-[3px] rounded-md border border-border bg-surface shadow-raised transition-transform duration-200 ease-out-soft motion-reduce:transition-none"
        style={{ width: `calc((100% - 6px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o, i) => {
        const selected = i === index;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role={tabs ? 'tab' : 'radio'}
            {...(tabs ? { 'aria-selected': selected, ...(o.controls ? { 'aria-controls': o.controls } : {}) } : { 'aria-checked': selected })}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                move(i + 1);
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                move(i - 1);
              }
            }}
            className={cn(
              'relative z-10 inline-flex h-8 items-center justify-center gap-1.5 rounded-md px-3.5 text-[0.8125rem] font-medium whitespace-nowrap outline-none transition-colors duration-[140ms] focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none [&_svg]:size-3.5',
              selected ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
