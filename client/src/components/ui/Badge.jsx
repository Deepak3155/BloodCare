import React from 'react';
import { cn } from '../../utils/cn';

export const Badge = ({ className, variant = 'default', children, ...props }) => {
  const variants = {
    default: 'bg-slate-100 text-[#172B4D] border border-[#E2E8F0]',
    primary: 'bg-[#142B4A]/10 text-[#142B4A] border border-[#142B4A]/20',
    navy: 'bg-[#142B4A]/10 text-[#142B4A] border border-[#142B4A]/20',
    teal: 'bg-[#0D9488]/10 text-[#0D9488] border border-[#0D9488]/20',
    coral: 'bg-[#F06464]/10 text-[#dc3e3e] border border-[#F06464]/20',
    secondary: 'bg-slate-100 text-[#64748B] border border-[#E2E8F0]',
    success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border border-amber-200',
    danger: 'bg-[#F06464]/10 text-[#dc3e3e] border border-[#F06464]/20',
    outline: 'text-[#172B4D] border border-[#E2E8F0] bg-transparent'
  };

  return (
    <div className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider transition-colors", variants[variant] || variants.default, className)} {...props}>
      {children}
    </div>
  );
};
