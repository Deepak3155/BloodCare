import React, { useEffect } from 'react';
import { cn } from '../../utils/cn';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

const SIZE_CLASSES = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-3xl',
};

export const Modal = ({ isOpen, onClose, title, description, footer, size = 'md', children, className }) => {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-[#142B4A]/50 backdrop-blur-sm transition-opacity animate-in fade-in" 
        onClick={onClose}
      ></div>
      
      {/* Dialog content */}
      <div 
        className={cn(
          "relative z-50 flex w-full max-h-[90vh] flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl animate-in fade-in-0 zoom-in-95",
          SIZE_CLASSES[size] || SIZE_CLASSES.md,
          className
        )}
      >
        <div className="shrink-0 flex flex-col space-y-1.5 px-6 pt-6 pb-3 text-left">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-[#172B4D] leading-none tracking-tight">{title}</h2>
            <button 
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#172B4D] transition-colors focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>
          {description && (
            <p className="text-sm text-[#64748B]">{description}</p>
          )}
        </div>
        
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-6 py-2 text-[#172B4D]", !footer && "pb-6")}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-6 py-4 border-t border-[#E2E8F0] bg-white">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
