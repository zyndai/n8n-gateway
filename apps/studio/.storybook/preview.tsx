import type { Preview } from '@storybook/nextjs-vite';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '../app/globals.css';
import { TooltipProvider } from '../components/ui/tooltip';

const preview: Preview = {
  parameters: {
    layout: 'padded',
    nextjs: { appDirectory: true },
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    // Fail a story's test on any accessibility violation (DESIGN_SYSTEM §1.6).
    a11y: { test: 'error' },
    backgrounds: {
      options: {
        canvas: { name: 'Canvas', value: '#f8f8ff' },
        surface: { name: 'Card', value: '#ffffff' },
      },
    },
    viewport: {
      options: {
        mobile375: { name: 'Phone 375', styles: { width: '375px', height: '812px' } },
        tablet768: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
        phone: { name: 'Phone 390', styles: { width: '390px', height: '844px' } },
        tablet: { name: 'Laptop 1024', styles: { width: '1024px', height: '768px' } },
        desktop: { name: 'Desktop 1440', styles: { width: '1440px', height: '900px' } },
        reference: { name: 'Reference 1680', styles: { width: '1680px', height: '1050px' } },
      },
    },
  },
  initialGlobals: { backgrounds: { value: 'canvas' } },
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="font-sans text-foreground antialiased">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};

export default preview;
