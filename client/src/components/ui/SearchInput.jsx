import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';

export const SearchInput = React.forwardRef(({ 
  className, 
  value, 
  onChange, 
  onClear, 
  placeholder = "Search...", 
  disabled = false,
  ...props 
}, ref) => {
  return (
    <div className={cn("relative w-full", className)}>
      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
        <Search className="h-4 w-4 text-[#64748B]" />
      </div>
      <input
        ref={ref}
        type="text"
        value={value}
        onChange={onChange}
        disabled={disabled}
        placeholder={placeholder}
        className="flex h-11 w-full rounded-xl border border-[#E2E8F0] bg-white pl-10 pr-9 py-2 text-sm font-medium text-[#172B4D] placeholder:text-[#64748B]/70 shadow-sm transition-all focus:border-[#0D9488] focus:outline-none focus:ring-2 focus:ring-[#0D9488]/20 hover:border-slate-300 disabled:bg-[#F5F7FA] disabled:text-[#64748B]"
        {...props}
      />
      {value && onClear && (
        <button
          type="button"
          onClick={onClear}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#64748B] hover:text-[#172B4D] transition-colors"
        >
          <X className="h-4 w-4" />
          <span className="sr-only">Clear search</span>
        </button>
      )}
    </div>
  );
});

SearchInput.displayName = 'SearchInput';
