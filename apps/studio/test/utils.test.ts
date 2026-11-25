import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn keeps the design-system classes', () => {
  it('a custom text size survives a text colour', () => {
    expect(cn('text-title', 'text-muted-foreground')).toBe('text-title text-muted-foreground');
    expect(cn('text-hero hero-gradient-text')).toBe('text-hero hero-gradient-text');
    expect(cn('text-chat-assistant text-muted-foreground')).toBe('text-chat-assistant text-muted-foreground');
  });
  it('two sizes still merge to the last one', () => expect(cn('text-small', 'text-title')).toBe('text-title'));
  it('card radius and shadows merge like the built-in ones', () => {
    expect(cn('rounded-md', 'rounded-card')).toBe('rounded-card');
    expect(cn('shadow-sm', 'shadow-composer')).toBe('shadow-composer');
  });
});
