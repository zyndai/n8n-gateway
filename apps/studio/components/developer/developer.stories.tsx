import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { QueryClient } from '@tanstack/react-query';
import { expect } from 'storybook/test';
import { AgentsPanel } from '@/components/developer/agents-panel';
import { CallsPanel } from '@/components/developer/calls-panel';
import { DeveloperFrame } from '@/components/developer/developer-frame';
import { DocsPanel } from '@/components/developer/docs-panel';
import { KeysPanel } from '@/components/developer/keys-panel';
import { N8nAccess } from '@/components/developer/n8n-access';
import { N8nPage } from '@/components/developer/n8n-page';
import { OverviewPanel } from '@/components/developer/overview-panel';
import { UsagePanel } from '@/components/developer/usage-panel';
import { WalletPanel } from '@/components/developer/wallet-panel';
import { PageFrame } from '@/components/page-frame';
import { DeveloperProviders, devKeys, type DevEnv } from '@/lib/developer-client';
import type { N8nAccessView } from '@/lib/developer-contracts';
import { SAMPLE_N8N } from '@/lib/developer-sample';

// The developer portal (docs/DEVELOPER_PORTAL_PLAN.md, P2.11): every page and every state of the n8n card, at desktop and
// phone width. They run in preview mode, so they show sample data and nothing leaves the browser.
const env: DevEnv = { preview: true, n8nUrl: 'https://n8n-gateway.zynd.ai', gatewayUrl: 'https://gateway.zynd.ai' };
const meta = { title: 'Developer/Portal', parameters: { layout: 'fullscreen', nextjs: { navigation: { pathname: '/developer' } } } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const desktop = { viewport: { value: 'desktop', isRotated: false } } as const;
const phone = { viewport: { value: 'mobile375', isRotated: false } } as const;

const page = (node: React.ReactNode, narrow = false) => (
  <DeveloperProviders env={env}>
    <PageFrame narrow={narrow}>{node}</PageFrame>
  </DeveloperProviders>
);

/** A cache with the n8n account already in a given state. */
function withAccess(view: N8nAccessView, node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
  client.setQueryData([...devKeys.n8n, true], view);
  return (
    <DeveloperProviders env={env} client={client}>
      <PageFrame narrow>{node}</PageFrame>
    </DeveloperProviders>
  );
}

const noSidewaysScroll: NonNullable<Story['play']> = async ({ canvasElement }) => {
  const root = canvasElement.ownerDocument.documentElement;
  await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
};

const owner = { name: 'Ada Lovelace', handle: 'ada-lovelace-x7k2', zyndId: 'zns:dev:preview' };
const framed = (node: React.ReactNode) => (
  <DeveloperFrame owner={owner} env={env}>
    {node}
  </DeveloperFrame>
);

export const Overview: Story = { render: () => framed(<PageFrame><OverviewPanel /></PageFrame>), globals: desktop };
export const Overview375: Story = { render: () => framed(<PageFrame><OverviewPanel /></PageFrame>), globals: phone, play: noSidewaysScroll };

export const N8nReady: Story = { render: () => page(<N8nPage />, true), globals: desktop };
export const N8nReady375: Story = { render: () => page(<N8nPage />, true), globals: phone, play: noSidewaysScroll };
export const N8nSettingUp: Story = { render: () => withAccess({ ...SAMPLE_N8N, state: 'none' }, <N8nPage />), globals: desktop };
export const N8nFailed: Story = { render: () => withAccess({ ...SAMPLE_N8N, state: 'failed', failedStep: 'credential', hasCredential: false }, <N8nPage />), globals: desktop };
export const N8nBusy: Story = { render: () => withAccess({ ...SAMPLE_N8N, state: 'failed', failedStep: 'credential', busy: true }, <N8nPage />), globals: desktop };
export const N8nLinkedAccount: Story = { render: () => withAccess({ ...SAMPLE_N8N, state: 'linked_external', hasCredential: false }, <N8nPage />), globals: desktop };
export const N8nNotSwitchedOn: Story = { render: () => withAccess({ ...SAMPLE_N8N, state: 'off' }, <N8nPage />), globals: desktop };
export const N8nCompactCard: Story = { render: () => page(<N8nAccess compact />, true), globals: desktop };

export const ApiKeys: Story = { render: () => page(<KeysPanel />), globals: desktop };
export const ApiKeys375: Story = { render: () => page(<KeysPanel />), globals: phone, play: noSidewaysScroll };
export const Usage: Story = { render: () => page(<UsagePanel />), globals: desktop };
export const Usage375: Story = { render: () => page(<UsagePanel />), globals: phone, play: noSidewaysScroll };
export const Agents: Story = { render: () => page(<AgentsPanel />), globals: desktop };
export const Agents375: Story = { render: () => page(<AgentsPanel />), globals: phone, play: noSidewaysScroll };
export const Calls: Story = { render: () => page(<CallsPanel />), globals: desktop };
export const Calls375: Story = { render: () => page(<CallsPanel />), globals: phone, play: noSidewaysScroll };
export const Wallet: Story = { render: () => page(<WalletPanel />), globals: desktop };
export const Wallet375: Story = { render: () => page(<WalletPanel />), globals: phone, play: noSidewaysScroll };
export const Docs: Story = { render: () => page(<DocsPanel />), globals: desktop };
export const Docs375: Story = { render: () => page(<DocsPanel />), globals: phone, play: noSidewaysScroll };
