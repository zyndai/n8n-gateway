import { cn } from '@/lib/utils';

/** The padded, centred frame most pages of the app sit in (the chat page uses its own). */
export function PageFrame({ children, className, narrow }: { children: React.ReactNode; className?: string; narrow?: boolean }) {
  return <div className={cn('mx-auto w-full px-4 py-6 sm:px-6 lg:px-9 lg:py-9', narrow ? 'max-w-[900px]' : 'max-w-[1500px]', className)}>{children}</div>;
}
