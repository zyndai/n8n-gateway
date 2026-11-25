import { Logo } from '@/components/logo';
import { FaintGrid } from '@/components/ds';

/** The frame of the pages before the app: a centred card on the canvas, under the logo. */
export function OnboardingFrame({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-background px-4 py-12">
      <FaintGrid className="absolute inset-x-0 top-0 h-[60%]" />
      <div className={`relative w-full ${wide ? 'max-w-[44rem]' : 'max-w-[28rem]'}`}>
        <div className="mb-8 flex justify-center">
          <Logo href="/welcome" />
        </div>
        {children}
      </div>
    </main>
  );
}
