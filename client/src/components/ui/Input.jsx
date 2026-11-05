import React from 'react';
import { cn } from '../../utils/cn';

export const Input = React.forwardRef(({ className, type = 'text', error, ...props }, ref) => {
  return (
    <div className="relative w-full">
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#172B4D] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] disabled:cursor-not-allowed disabled:bg-[#F5F7FA] disabled:text-[#64748B] transition-all shadow-sm hover:border-slate-300",
          error && "border-[#F06464] focus:ring-[#F06464]/20 focus:border-[#F06464]",
          className
        )}
        ref={ref}
        {...props}
      />
      {error && (
        <p className="mt-1.5 text-xs text-[#F06464] font-semibold">{error}</p>
      )}
    </div>
  );
});

Input.displayName = 'Input';
