import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle, XCircle, AlertCircle, Info, X } from 'lucide-react';
import { cn } from '../../utils/cn';

// Simple global toast state manager for a lightweight app
let toastCallback = null;

export const toast = {
  success: (message) => toastCallback?.({ type: 'success', message }),
  error: (message) => toastCallback?.({ type: 'error', message }),
  warning: (message) => toastCallback?.({ type: 'warning', message }),
  info: (message) => toastCallback?.({ type: 'info', message }),
};

export const ToastProvider = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    toastCallback = (t) => {
      const id = Math.random().toString(36).substr(2, 9);
      setToasts((prev) => {
        // Prevent stacking duplicate toast messages
        if (prev.some((existing) => existing.message === t.message)) {
          return prev;
        }
        return [...prev, { ...t, id }];
      });
      setTimeout(() => {
        setToasts((prev) => prev.filter((toast) => toast.id !== id));
      }, 5000);
    };
    return () => { toastCallback = null; };
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return createPortal(
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <Toast key={t.id} type={t.type} message={t.message} onClose={() => removeToast(t.id)} />
      ))}
    </div>,
    document.body
  );
};

const Toast = ({ type, message, onClose }) => {
  const icons = {
    success: <CheckCircle className="h-5 w-5 text-[#0D9488] shrink-0" />,
    error: <XCircle className="h-5 w-5 text-[#F06464] shrink-0" />,
    warning: <AlertCircle className="h-5 w-5 text-amber-500 shrink-0" />,
    info: <Info className="h-5 w-5 text-[#142B4A] shrink-0" />
  };

  const borderAccents = {
    success: 'border-l-4 border-l-[#0D9488]',
    error: 'border-l-4 border-l-[#F06464]',
    warning: 'border-l-4 border-l-amber-500',
    info: 'border-l-4 border-l-[#142B4A]'
  };

  return (
    <div className={cn("pointer-events-auto flex items-center justify-between w-84 p-4 rounded-2xl bg-white shadow-xl border border-[#E2E8F0] animate-in slide-in-from-right-8 duration-200", borderAccents[type] || borderAccents.info)}>
      <div className="flex items-center gap-3">
        {icons[type]}
        <p className="text-sm font-semibold text-[#172B4D] leading-snug">{message}</p>
      </div>
      <button 
        onClick={onClose} 
        className="rounded-lg p-1 text-[#64748B] hover:text-[#172B4D] hover:bg-slate-100 transition-colors focus:outline-none"
      >
        <X className="h-4 w-4" />
        <span className="sr-only">Dismiss</span>
      </button>
    </div>
  );
};
