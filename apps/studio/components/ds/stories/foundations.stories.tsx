import type { Meta, StoryObj } from '@storybook/nextjs-vite';

// Foundations: the tokens in app/globals.css (DESIGN_SYSTEM §2). Contrast figures are the measured ones in the spec.
const meta = { title: 'Foundations/Tokens', parameters: { layout: 'padded' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const colours: [string, string, string][] = [
  ['Canvas', 'var(--canvas)', 'Page background and cards'],
  ['Sidebar', 'var(--surface-2)', 'Sidebar and secondary surfaces'],
  ['Track', 'var(--track)', 'Segmented control, composer bar, table header, hover'],
  ['Border', 'var(--border)', 'Hairlines and dividers'],
  ['Foreground', 'var(--foreground)', 'Text'],
  ['Muted text', 'var(--muted-foreground)', 'Secondary text and icons'],
  ['Primary', 'var(--primary)', 'Black buttons, count badge'],
  ['Violet', 'var(--violet)', 'Charts, the AI orb, small markers'],
  ['Violet soft', 'var(--violet-soft)', 'Violet tiles and bars'],
  ['Cyan', 'var(--cyan)', 'Charts, small markers'],
  ['Cyan soft', 'var(--cyan-soft)', 'Cyan tiles and bars'],
  ['Gold', 'var(--gold)', 'Charts, small markers'],
  ['Mint', 'var(--mint)', 'Live and fine: fills and marks, never text'],
  ['Mint ink', 'var(--mint-ink)', 'Green text on mint soft'],
  ['Amber ink', 'var(--orange-ink)', 'Running or held chips on amber soft'],
  ['Rose ink', 'var(--pink-ink)', 'Pending or failed chips on rose soft'],
  ['Destructive', 'var(--destructive)', 'Delete and errors'],
];

export const Colours: Story = {
  render: () => (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
      {colours.map(([name, value, use]) => (
        <div key={name} className="overflow-hidden rounded-card border border-border bg-surface">
          <div className="h-16 border-b border-border" style={{ background: value }} />
          <div className="p-3">
            <p className="text-small font-semibold">{name}</p>
            <p className="font-mono text-small text-muted-foreground">{value}</p>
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
      <p className="text-display">text-display · How can I help you today?</p>
      <p className="text-heading">text-heading · Agenda: Project Kickoff</p>
      <p className="text-title">text-title · Needs your review</p>
      <p className="text-lead">text-lead · Is BA 117 on 7 July on time?</p>
      <p className="text-body">text-body, 16/24 · BA 117 is delayed by about 45 minutes and now leaves at 15:25. The default for paragraphs, tables, the sidebar and controls.</p>
      <p className="text-small text-muted-foreground">text-small, 14/20 · Secondary text and metadata.</p>
      <p className="text-caption uppercase">text-caption, 12/16 · Needs you</p>
      <p className="font-mono text-small">font-mono · 0x9f2c…41ab · did:zynd:abc123</p>
      <p className="text-body tabular-nums">tabular-nums · 1,111.11 / 8,888.88</p>
    </div>
  ),
};

export const RadiiAndElevation: Story = {
  render: () => (
    <div className="flex flex-wrap gap-6">
      {[
        ['rounded-sm · 6', 'rounded-sm'],
        ['rounded-md · 10 (controls)', 'rounded-md'],
        ['rounded-lg · 12', 'rounded-lg'],
        ['rounded-card · 14 (cards)', 'rounded-card'],
      ].map(([label, cls]) => (
        <div key={label} className={`flex h-24 w-40 items-center justify-center border border-border bg-surface text-small ${cls}`}>
          {label}
        </div>
      ))}
      {[
        ['shadow-raised (selected control)', 'shadow-raised border border-border'],
        ['shadow-card-hover', 'shadow-card-hover'],
        ['shadow-composer', 'shadow-composer'],
      ].map(([label, cls]) => (
        <div key={label} className={`flex h-24 w-40 items-center justify-center rounded-card bg-surface text-center text-small ${cls}`}>
          {label}
        </div>
      ))}
    </div>
  ),
};

export const Texture: Story = {
  render: () => (
    <div className="relative h-48 overflow-hidden rounded-card border border-border bg-surface">
      <div className="absolute inset-0 bg-dots opacity-60" />
      <p className="relative p-6 text-small text-muted-foreground">bg-dots: the faint dotted texture (composer, Insights)</p>
    </div>
  ),
};
