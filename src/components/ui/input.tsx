import * as React from 'react';
import { cn } from '@/src/lib/utils';

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          'flex h-9 w-full rounded-lg border border-[#E6DFD1] bg-white px-3 py-1.5 text-sm text-[#18241E] placeholder:text-[#8A9790] transition-colors focus-visible:outline-none focus-visible:border-[#163A2B] focus-visible:ring-2 focus-visible:ring-[#163A2B]/15 disabled:cursor-not-allowed disabled:opacity-50',
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => {
  return (
    <textarea
      className={cn(
        'flex min-h-[84px] w-full rounded-lg border border-[#E6DFD1] bg-white px-3 py-2 text-sm text-[#18241E] placeholder:text-[#8A9790] transition-colors focus-visible:outline-none focus-visible:border-[#163A2B] focus-visible:ring-2 focus-visible:ring-[#163A2B]/15 disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      ref={ref}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export { Input, Textarea };
