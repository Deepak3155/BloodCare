import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { AlertTriangle } from 'lucide-react';

export const ConfirmDialog = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = "Are you sure?", 
  description = "This action cannot be undone.", 
  confirmText = "Confirm", 
  cancelText = "Cancel",
  variant = 'danger',
  isLoading = false
}) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="sm:max-w-[425px]">
      <div className="flex flex-col items-center justify-center p-2 text-center">
        <div className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${variant === 'danger' ? 'bg-[#F06464]/10 text-[#F06464]' : 'bg-[#0D9488]/10 text-[#0D9488]'} mb-4 border border-current/10 shadow-sm`}>
          <AlertTriangle className="h-7 w-7" />
        </div>
        <h3 className="text-xl font-bold leading-6 text-[#172B4D] mb-2">{title}</h3>
        <p className="text-sm text-[#64748B] mb-6 leading-relaxed max-w-sm">{description}</p>
        
        <div className="flex w-full flex-col-reverse sm:flex-row sm:justify-end sm:space-x-3 gap-2">
          <Button 
            type="button" 
            variant="outline" 
            onClick={onClose} 
            disabled={isLoading} 
            className="w-full sm:w-auto"
          >
            {cancelText}
          </Button>
          <Button 
            type="button" 
            variant={variant} 
            onClick={onConfirm} 
            isLoading={isLoading}
            className="w-full sm:w-auto"
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
