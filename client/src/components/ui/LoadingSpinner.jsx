import React from 'react';
import { cn } from '../../utils/cn';

export const LoadingSpinner = ({ className, size = 'md', text = 'Loading...' }) => {
  const sizes = {
    sm: 'h-5 w-5 border-2',
    md: 'h-10 w-10 border-3',
    lg: 'h-14 w-14 border-4'
  };

  return (
    <div className={cn("flex flex-col items-center justify-center p-8", className)}>
      <div className={cn("rounded-full border-[#E2E8F0] border-t-[#0D9488] animate-spin shadow-sm", sizes[size])}></div>
      {text && <p className="mt-4 text-sm text-[#64748B] font-bold animate-pulse tracking-wide">{text}</p>}
    </div>
  );
};
