import React from 'react';
import { cn } from '../../utils/cn';

export const Button = React.forwardRef(({ 
  className, 
  variant = 'primary', 
  size = 'md', 
  isLoading = false, 
  disabled, 
  children, 
  ...props 
}, ref) => {
  const baseStyles = 'inline-flex items-center justify-center rounded-xl font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer';
  
  const variants = {
    primary: 'bg-[#142B4A] text-white hover:bg-[#1f3b64] shadow-sm shadow-[#142B4A]/10',
    teal: 'bg-[#0D9488] text-white hover:bg-[#0f766e] shadow-sm shadow-[#0D9488]/15',
    coral: 'bg-[#F06464] text-white hover:bg-[#dc3e3e] shadow-sm shadow-[#F06464]/15',
    secondary: 'bg-slate-100 text-[#172B4D] hover:bg-slate-200 border border-[#E2E8F0]',
    outline: 'border border-[#E2E8F0] bg-white text-[#172B4D] hover:bg-slate-50 hover:border-slate-300 shadow-sm',
    ghost: 'hover:bg-slate-100 hover:text-[#172B4D] text-[#64748B]',
    danger: 'bg-[#F06464] text-white hover:bg-[#dc3e3e] shadow-sm shadow-[#F06464]/15',
    link: 'text-[#0D9488] underline-offset-4 hover:underline p-0 h-auto'
  };

  const sizes = {
    sm: 'h-9 px-4 text-xs font-semibold',
    md: 'h-11 px-6 text-sm',
    lg: 'h-12 px-8 text-base',
    icon: 'h-11 w-11 p-0'
  };

  return (
    <button
      ref={ref}
      disabled={disabled || isLoading}
      className={cn(baseStyles, variants[variant] || variants.primary, sizes[size] || sizes.md, className)}
      {...props}
    >
      {isLoading && (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
        </svg>
      )}
      {children}
    </button>
  );
});

Button.displayName = 'Button';
