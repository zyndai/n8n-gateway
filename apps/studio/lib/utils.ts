import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

// tailwind-merge must know the design system's own text sizes and radius (app/globals.css @theme), or it reads
// `text-title` as a colour and drops it next to `text-muted-foreground` (DESIGN_SYSTEM §2.3).
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['display', 'hero', 'chat-user', 'doc-title', 'title', 'chat-assistant', 'body', 'small', 'micro'],
      radius: ['card'],
      shadow: ['hairline', 'card-hover', 'composer', 'pill', 'glow-ai'],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
