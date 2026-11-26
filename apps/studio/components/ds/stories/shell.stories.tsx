import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Home, IdCard, Inbox, LogOut, Plus, Settings } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { AppShell, LiveBadge, markerFor, ProfileSelector, PromoCard, Sidebar, SidebarAssistantItem, SidebarNavItem, SidebarSection } from '../shell';
import { ASSISTANTS, OWNER } from './sample-data';

const meta = { title: 'Shell/App shell', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

function StudioSidebar({ passport = 'verified' as const, promo = true }) {
  return (
    <Sidebar
      top={<span className="text-[15px] font-semibold tracking-tight">Zynd Studio</span>}
      bottom={
        <>
          {promo ? <PromoCard title="Share Flight Watch with other businesses on Zynd" action={{ label: 'Preview listing', href: '#preview' }} /> : null}
          <SidebarNavItem href="#settings" icon={Settings} label="Settings" />
          <ProfileSelector name={OWNER.name} handle={OWNER.handle} passport={passport} menu={[{ label: 'Your passport', icon: IdCard }, { label: 'Sign out', icon: LogOut }]} />
        </>
      }
    >
      <SidebarSection title="Workspace">
        <SidebarNavItem href="#home" icon={Home} label="Home" active />
        <SidebarNavItem href="#review" icon={Inbox} label="Needs review" count={2} />
      </SidebarSection>
      <SidebarSection title="Your assistants" action={{ label: 'Create', href: '#create' }}>
        {ASSISTANTS.map((a) => (
          <SidebarAssistantItem key={a.id} href={`#${a.id}`} name={a.name} marker={markerFor(a.id)} readiness={a.readiness} />
        ))}
      </SidebarSection>
    </Sidebar>
  );
}

export const Desktop: Story = {
  globals: { viewport: { value: 'reference' } },
  render: () => (
    <AppShell
      sidebar={<StudioSidebar />}
      toolbarStart={
        <Button variant="outline" size="sm">
          <Plus /> New assistant
        </Button>
      }
    >
      <div className="p-9">
        <p className="text-display">Hello, Maya</p>
        <p className="mt-2 text-muted-foreground">Main area. Pages render here.</p>
      </div>
    </AppShell>
  ),
};

export const Phone: Story = {
  globals: { viewport: { value: 'phone' } },
  render: Desktop.render,
};

export const SidebarOnly: Story = {
  render: () => (
    <div className="h-[760px] w-[270px] border-r border-border bg-sidebar">
      <StudioSidebar />
    </div>
  ),
};

export const LiveBadges: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <div className="flex gap-3">
      <LiveBadge count={2} />
      <LiveBadge count={0} />
    </div>
  ),
};

export const ProfileStates: Story = {
  parameters: { layout: 'padded' },
  render: () => (
    <div className="flex w-[270px] flex-col gap-3">
      {(['claimed', 'verified', 'failed', 'unavailable'] as const).map((p) => (
        <ProfileSelector key={p} name={OWNER.name} handle={OWNER.handle} passport={p} menu={[{ label: 'Sign out', icon: LogOut }]} />
      ))}
    </div>
  ),
};
