import React, { useEffect } from 'react';
import { cn } from '../../utils/cn';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

export const Modal = ({ isOpen, onClose, title, description, children, className }) => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-[#142B4A]/50 backdrop-blur-sm transition-opacity animate-in fade-in" 
        onClick={onClose}
      ></div>
      
      {/* Dialog content */}
      <div 
        className={cn(
          "relative z-50 grid w-full max-w-lg gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl animate-in fade-in-0 zoom-in-95",
          className
        )}
      >
        <div className="flex flex-col space-y-1.5 text-left">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#172B4D] leading-none tracking-tight">{title}</h2>
            <button 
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
        
        <div className="py-2 text-[#172B4D]">{children}</div>
      </div>
    </div>,
    document.body
  );
};
