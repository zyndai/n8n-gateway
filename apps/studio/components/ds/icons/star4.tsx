import * as React from 'react';

/** The four-point star used on assistant tiles and the assistant avatar (not part of Lucide). */
export function Star4({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M12 1.5c.6 4.9 2.1 7.9 4.4 9.2 1.6.9 3.6 1.3 6.1 1.3-2.5 0-4.5.4-6.1 1.3-2.3 1.3-3.8 4.3-4.4 9.2-.6-4.9-2.1-7.9-4.4-9.2C6 12.4 4 12 1.5 12c2.5 0 4.5-.4 6.1-1.3C9.9 9.4 11.4 6.4 12 1.5Z" />
    </svg>
  );
}
