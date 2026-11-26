import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { expect } from 'storybook/test';
import { ActivitySkeleton, AssistantSkeleton, BuilderSkeleton, ChatSkeleton, HomeSkeleton, ReviewSkeleton, SettingsSkeleton } from '../skeletons';

// One loader per page (docs/STUDIO_UX_PLAN.md, step 3b). Each is rendered at 375, 768 and 1440 px wide, and the test fails
// if the page scrolls sideways.
const meta = { title: 'Loading/Skeletons', parameters: { layout: 'fullscreen' } } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const noSidewaysScroll: NonNullable<Story['play']> = async ({ canvasElement }) => {
  const root = canvasElement.ownerDocument.documentElement;
  await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  for (const el of canvasElement.querySelectorAll<HTMLElement>('[data-slot="bone"]')) {
    await expect(el.getBoundingClientRect().right).toBeLessThanOrEqual(root.clientWidth + 1);
  }
};

const pages = {
  Home: <HomeSkeleton />,
  Assistant: <AssistantSkeleton />,
  Review: <ReviewSkeleton />,
  Settings: <SettingsSkeleton />,
  Chat: <ChatSkeleton />,
  ChatWithQuestion: <ChatSkeleton ask="Is BA 117 on 7 July on time?" />,
  Builder: <BuilderSkeleton />,
  Activity: <div className="p-4"><ActivitySkeleton /></div>,
} as const;
const widths = { 375: 'mobile375', 768: 'tablet768', 1440: 'desktop' } as const;

const make = (name: keyof typeof pages, w: keyof typeof widths): Story => ({
  render: () => pages[name],
  globals: { viewport: { value: widths[w], isRotated: false } },
  play: noSidewaysScroll,
});

export const Home375 = make('Home', 375);
export const Home768 = make('Home', 768);
export const Home1440 = make('Home', 1440);
export const Assistant375 = make('Assistant', 375);
export const Assistant768 = make('Assistant', 768);
export const Assistant1440 = make('Assistant', 1440);
export const Review375 = make('Review', 375);
export const Review768 = make('Review', 768);
export const Review1440 = make('Review', 1440);
export const Settings375 = make('Settings', 375);
export const Settings768 = make('Settings', 768);
export const Settings1440 = make('Settings', 1440);
export const Chat375 = make('Chat', 375);
export const Chat768 = make('Chat', 768);
export const Chat1440 = make('Chat', 1440);
export const ChatWithQuestion375 = make('ChatWithQuestion', 375);
export const Builder375 = make('Builder', 375);
export const Builder768 = make('Builder', 768);
export const Builder1440 = make('Builder', 1440);
export const Activity375 = make('Activity', 375);
