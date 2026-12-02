'use client';

// The Suggestions on the Create assistant screen: ready-made assistants from the demo story. Picking one copies its
// prompt into the composer; sending it unchanged sets the assistant up from its tested setup (lib/builder/recipe.ts).
import * as React from 'react';
import { Bot, Building2, Check, Flag, Mail, ShieldCheck, Wallet, type IconComponent } from '@/components/icons';
import { Badge } from '@/components/ui/badge';
import { SegmentedControl } from '@/components/ui/segmented';
import { copy } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { RECIPE_CATEGORIES, type Recipe, type RecipeCategory, type RecipeIcon } from '@/lib/recipes';
import { cn } from '@/lib/utils';

export const RECIPE_ICON: Record<RecipeIcon, IconComponent> = { shield: ShieldCheck, mail: Mail, wallet: Wallet, building: Building2, flag: Flag };

type Tab = 'all' | RecipeCategory;

export function RecipeSuggestions({ recipes, selected, onPick, disabled }: { recipes: readonly Recipe[]; selected: string | null; onPick: (recipe: Recipe) => void; disabled?: boolean }) {
  const [tab, setTab] = React.useState<Tab>('all');
  const t = copy.create.suggestions;
  const tabs = (['all', ...RECIPE_CATEGORIES] as Tab[]).filter((k) => k === 'all' || recipes.some((r) => r.category === k)).map((value) => ({ value, label: t.tabs[value], controls: 'recipe-list' }));
  const shown = recipes.filter((r) => tab === 'all' || r.category === tab);
  const headingId = React.useId();

  return (
    <section aria-labelledby={headingId} className="space-y-4" data-tour="builder-suggestions">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 space-y-1">
          <h2 id={headingId} className="text-title">
            {t.title}
          </h2>
          <p className="text-small text-muted-foreground">{t.body}</p>
        </div>
        <SegmentedControl kind="tabs" label={t.tabsLabel} options={tabs} value={tab} onChange={setTab} className="max-w-full overflow-x-auto" />
      </div>
      <ul id="recipe-list" role="tabpanel" className="grid gap-3 sm:grid-cols-2">
        {shown.map((r) => (
          <li key={r.id} className={cn(r.featured && tab === 'all' ? 'sm:col-span-2' : '')}>
            <SuggestionCard recipe={r} selected={selected === r.id} onPick={() => onPick(r)} disabled={disabled} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function SuggestionCard({ recipe, selected, onPick, disabled }: { recipe: Recipe; selected: boolean; onPick: () => void; disabled?: boolean }) {
  const Icon = RECIPE_ICON[recipe.icon];
  const t = copy.create.suggestions;
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'group relative flex h-full w-full flex-col gap-3 rounded-card border bg-card p-4 text-left transition-[border-color,box-shadow] duration-150 outline-none hover:border-foreground/25 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-60',
        selected ? 'border-foreground shadow-raised ring-1 ring-foreground' : 'border-border',
      )}
    >
      <div className="flex w-full items-start gap-3">
        <span className={cn('inline-flex size-9 shrink-0 items-center justify-center rounded-lg border', selected ? 'border-foreground bg-foreground text-background' : 'border-border bg-track text-foreground')}>
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pr-20">
            <span className="text-body font-semibold">{recipe.name}</span>
            {recipe.featured ? <Badge variant="secondary">{t.featured}</Badge> : null}
          </div>
          <p className="mt-0.5 text-small text-muted-foreground">{recipe.tagline}</p>
        </div>
        <span
          aria-hidden
          className={cn(
            'absolute top-4 right-4 hidden items-center gap-1 rounded-md px-2 py-1 text-caption sm:inline-flex',
            selected ? 'bg-foreground text-background' : 'text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100',
          )}
        >
          {selected ? <Check className="size-3" /> : null}
          {selected ? t.selected : t.use}
        </span>
      </div>
      <div className="mt-auto flex w-full flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
        <span className="text-caption text-muted-foreground">{t.hires}</span>
        <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {recipe.helpers.map((h) => (
            <li key={h.name} className="inline-flex items-center gap-1 rounded-md bg-track px-2 py-0.5 text-caption text-foreground">
              <Bot className="size-3 text-muted-foreground" aria-hidden />
              {h.name}
            </li>
          ))}
        </ul>
        <span className="text-caption font-medium tabular-nums text-foreground">{t.perUse(formatUsd(recipe.priceUsd))}</span>
      </div>
    </button>
  );
}
