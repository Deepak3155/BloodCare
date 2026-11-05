import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../utils/cn';

export const Checkbox = React.forwardRef(({ 
  className, 
  id, 
  checked = false, 
  onChange, 
  disabled = false, 
  label, 
  description, 
  error,
  ...props 
}, ref) => {
  const generatedId = id || (label ? `cb-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

  return (
    <div className={cn("flex items-start space-x-3", className)}>
      <div className="relative flex items-center pt-0.5">
        <input
          ref={ref}
          type="checkbox"
          id={generatedId}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
          className="peer sr-only"
          {...props}
        />
        <label
          htmlFor={generatedId}
          className={cn(
            "flex h-5 w-5 cursor-pointer items-center justify-center rounded-lg border border-[#E2E8F0] bg-white transition-all shadow-sm",
            "peer-focus-visible:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-[#0D9488]/30 peer-focus-visible:ring-offset-1",
            "peer-checked:border-[#0D9488] peer-checked:bg-[#0D9488] peer-checked:text-white",
            disabled && "cursor-not-allowed bg-[#F5F7FA] opacity-50",
            error && "border-[#F06464]"
          )}
        >
          {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
        </label>
      </div>
      {(label || description) && (
        <div className="flex flex-col">
          {label && (
            <label htmlFor={generatedId} className={cn("text-sm font-semibold text-[#172B4D] cursor-pointer select-none", disabled && "cursor-not-allowed opacity-60")}>
              {label}
            </label>
          )}
          {description && (
            <p className="text-xs text-[#64748B] leading-normal">{description}</p>
          )}
          {error && (
            <p className="mt-1 text-xs font-semibold text-[#F06464]">{error}</p>
          )}
        </div>
      )}
    </div>
  );
});

Checkbox.displayName = 'Checkbox';
