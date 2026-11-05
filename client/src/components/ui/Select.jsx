import React from 'react';
import { cn } from '../../utils/cn';
import { ChevronDown } from 'lucide-react';

export const Select = React.forwardRef(({ className, error, children, ...props }, ref) => {
  return (
    <div className="relative w-full">
      <select
        ref={ref}
        className={cn(
          "flex h-11 w-full appearance-none rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#172B4D] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 focus:border-[#0D9488] disabled:cursor-not-allowed disabled:bg-[#F5F7FA] disabled:text-[#64748B] transition-all shadow-sm hover:border-slate-300 pr-10",
          error && "border-[#F06464] focus:ring-[#F06464]/20 focus:border-[#F06464]",
          className
        )}
        {...props}
      >
        {children}
      </select>
      <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3.5">
        <ChevronDown className="h-4 w-4 text-[#64748B]" />
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-[#F06464] font-semibold">{error}</p>
      )}
    </div>
  );
});

Select.displayName = 'Select';
