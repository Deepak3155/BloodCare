import React from 'react';
import { FileQuestion } from 'lucide-react';
import { cn } from '../../utils/cn';

export const EmptyState = ({ 
  icon: Icon = FileQuestion, 
  title = "No data available", 
  description = "There is currently no data to display in this section.", 
  action, 
  className 
}) => {
  return (
    <div className={cn("flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#E2E8F0] bg-white/70 p-10 text-center animate-in fade-in transition-all hover:bg-white shadow-sm", className)}>
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5F7FA] border border-[#E2E8F0] shadow-sm mb-5 text-[#64748B]">
        <Icon className="h-8 w-8 text-[#0D9488]" />
      </div>
      <h3 className="text-xl font-bold text-[#172B4D] tracking-tight">{title}</h3>
      <p className="mt-2 text-sm text-[#64748B] font-medium max-w-sm mb-6 leading-relaxed">{description}</p>
      {action}
    </div>
  );
};
