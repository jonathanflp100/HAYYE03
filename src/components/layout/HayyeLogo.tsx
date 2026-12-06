import * as React from 'react';
import { cn } from '@/src/lib/utils';

export function HayyeLogo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="16" cy="16" r="14.5" stroke="#C9A35A" strokeWidth="1.25" />
        <path
          d="M16 6.5C16 6.5 21.5 11.5 21.5 17C21.5 20.5 19.1 23.5 16 25C12.9 23.5 10.5 20.5 10.5 17C10.5 11.5 16 6.5 16 6.5Z"
          stroke="#C9A35A"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M16 10.5V24.5"
          stroke="#C9A35A"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <path
          d="M16 16.5L19.5 13.8M16 19.5L12.5 16.8"
          stroke="#C9A35A"
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <span className="font-serif text-xl font-semibold tracking-[0.14em] text-[#C9A35A] whitespace-nowrap">
          HAYYE
        </span>
      )}
    </div>
  );
}
