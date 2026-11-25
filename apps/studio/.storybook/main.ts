import type { StorybookConfig } from '@storybook/nextjs-vite';

// Zynd Studio's design-system catalogue (docs/studio/DESIGN_SYSTEM.md §6). Every component in components/ds and
// the customised components/ui has stories; the a11y addon checks each one, and `npm run test-storybook` runs them
// as tests (vitest + Playwright Chromium).
const config: StorybookConfig = {
  stories: ['../components/**/*.mdx', '../components/**/*.stories.@(ts|tsx)'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y', '@storybook/addon-vitest'],
  framework: { name: '@storybook/nextjs-vite', options: {} },
  staticDirs: ['../public'],
  core: { disableTelemetry: true },
};

export default config;
