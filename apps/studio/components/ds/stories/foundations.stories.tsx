import type { Meta, StoryObj } from '@storybook/nextjs-vite';

// Foundations: the tokens in app/globals.css (DESIGN_SYSTEM §2). Contrast figures are the measured ones in the spec.
const meta = { title: 'Foundations/Tokens', parameters: { layout: 'padded' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const colours: [string, string, string][] = [
  ['Canvas', 'var(--canvas)', 'Page background'],
  ['Surface', 'var(--surface)', 'Cards, sidebar, composer'],
  ['Foreground', 'var(--foreground)', 'Text · 17.2:1 on canvas'],
  ['Muted text', 'var(--muted-foreground)', 'Secondary text · 4.95:1 on canvas'],
  ['Border', 'var(--border)', 'Hairlines (decorative)'],
  ['Primary', 'var(--primary)', 'Actions, focus · white text 4.62:1'],
  ['Primary strong', 'var(--primary-strong)', 'Purple text on tints · 5.63:1'],
  ['Lavender soft', 'var(--lavender-soft)', 'Active nav, soft pills, panels'],
  ['Mint', 'var(--mint)', 'Fills and marks only, never text'],
  ['Mint ink', 'var(--mint-ink)', 'Mint text · 4.98:1 on mint soft'],
  ['Indigo', 'var(--indigo)', 'Assistant marker'],
  ['Teal', 'var(--teal)', 'Assistant marker'],
  ['Pink ink', 'var(--pink-ink)', 'Needs you · 5.54:1 on pink soft'],
  ['Orange ink', 'var(--orange-ink)', 'Held / paused · 4.58:1 on orange soft'],
  ['Grey ink', 'var(--grey-ink)', 'Done / draft · 6.86:1 on grey soft'],
  ['Destructive', 'var(--destructive)', 'Delete, errors · 5.18:1 on white'],
];

export const Colours: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {colours.map(([name, value, use]) => (
        <div key={name} className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="h-16 border-b border-border" style={{ background: value }} />
          <div className="p-3">
            <p className="text-sm font-semibold">{name}</p>
            <p className="font-mono text-xs text-muted-foreground">{value}</p>
            <p className="mt-1 text-small text-muted-foreground">{use}</p>
          </div>
        </div>
      ))}
    </div>
  ),
};

export const Typography: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <p className="text-display">Hello, Maya</p>
      <p className="text-hero hero-gradient-text">How can I help you today?</p>
      <p className="text-chat-user">Is BA 117 on 7 July on time?</p>
      <p className="text-doc-title">Agenda: Project Kickoff</p>
      <p className="text-title">Needs your review</p>
      <p className="text-chat-assistant">BA 117 is delayed by about 45 minutes and now leaves at 15:25.</p>
      <p className="text-body">Body text, 15/22. The default for paragraphs and controls.</p>
      <p className="text-small text-muted-foreground">Small, 13/18. Subtitles, table cells, meta.</p>
      <p className="text-micro uppercase">Needs you</p>
    </div>
  ),
};

export const RadiiAndElevation: Story = {
  render: () => (
    <div className="flex flex-wrap gap-6">
      {[
        ['rounded-sm · 8', 'rounded-sm'],
        ['rounded-md · 12', 'rounded-md'],
        ['rounded-lg · 18', 'rounded-lg'],
        ['rounded-card · 20', 'rounded-card'],
        ['rounded-full · pill', 'rounded-full'],
      ].map(([label, cls]) => (
        <div key={label} className={`flex h-24 w-40 items-center justify-center border border-border bg-surface text-small ${cls}`}>
          {label}
        </div>
      ))}
      {[
        ['shadow-hairline', 'shadow-hairline'],
        ['shadow-card-hover', 'shadow-card-hover'],
        ['shadow-composer', 'shadow-composer'],
        ['shadow-pill', 'shadow-pill'],
        ['glow-ai', 'glow-ai'],
      ].map(([label, cls]) => (
        <div key={label} className={`flex h-24 w-40 items-center justify-center rounded-card bg-surface text-small ${cls}`}>
          {label}
        </div>
      ))}
    </div>
  ),
};

export const GradientsAndGrid: Story = {
  render: () => (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-6">
        <div className="h-24 w-64 rounded-card bg-brand-gradient" title="--gradient-brand" />
        <div className="h-24 w-64 rounded-card" style={{ background: 'var(--gradient-hero)' }} title="--gradient-hero" />
        <div className="flex h-24 w-64 items-center justify-center rounded-full border-gradient-outline text-sm">border-gradient-outline</div>
      </div>
      <div className="relative h-64 overflow-hidden rounded-card border border-border bg-background">
        <div className="absolute inset-0 bg-faint-grid" />
        <p className="relative p-6 text-small text-muted-foreground">bg-faint-grid fades into the canvas</p>
      </div>
    </div>
  ),
};
