import React from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from './Button';
import { cn } from '../../utils/cn';

export const ErrorState = ({ title = "Something went wrong", message = "An error occurred while loading data.", onRetry, className }) => {
  return (
    <div className={cn("flex flex-col items-center justify-center p-10 text-center rounded-2xl border border-[#F06464]/30 bg-[#F06464]/5 shadow-sm animate-in fade-in zoom-in-95", className)}>
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white border border-[#F06464]/20 shadow-sm mb-5 text-[#F06464]">
        <AlertCircle className="h-8 w-8" />
      </div>
      <h3 className="text-xl font-bold text-[#172B4D] tracking-tight">{title}</h3>
      <p className="mt-2 text-sm text-[#64748B] font-medium max-w-md leading-relaxed">{message}</p>
      {onRetry && (
        <Button variant="danger" className="mt-6 font-bold px-8 shadow-[#F06464]/20" onClick={onRetry}>
          Try Again
        </Button>
      )}
    </div>
  );
};
