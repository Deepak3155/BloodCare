import React from 'react';
import { cn } from '../../utils/cn';

export const RadioGroup = ({ 
  name, 
  options = [], 
  value, 
  onChange, 
  disabled = false, 
  className 
}) => {
  return (
    <div className={cn("space-y-2.5", className)}>
      {options.map((option) => {
        const isSelected = value === option.value;
        const optionId = `${name}-${option.value}`;

        return (
          <label
            key={option.value}
            htmlFor={optionId}
            className={cn(
              "flex items-start p-3.5 rounded-xl border border-[#E2E8F0] bg-white cursor-pointer transition-all hover:border-slate-300 shadow-sm",
              isSelected && "border-[#0D9488] ring-1 ring-[#0D9488] bg-[#0D9488]/5",
              disabled && "cursor-not-allowed bg-[#F5F7FA] opacity-50"
            )}
          >
            <div className="flex items-center pt-0.5 mr-3">
              <input
                type="radio"
                id={optionId}
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={() => !disabled && onChange?.(option.value)}
                disabled={disabled}
                className="sr-only peer"
              />
              <div className={cn(
                "h-4 w-4 rounded-full border border-[#E2E8F0] bg-white flex items-center justify-center transition-all",
                isSelected && "border-[#0D9488]"
              )}>
                {isSelected && (
                  <div className="h-2 w-2 rounded-full bg-[#0D9488]" />
                )}
              </div>
            </div>
            <div className="flex flex-col">
              <span className={cn("text-sm font-semibold text-[#172B4D]", isSelected && "text-[#0D9488]")}>
                {option.label}
              </span>
              {option.description && (
                <span className="text-xs text-[#64748B] mt-0.5">{option.description}</span>
              )}
            </div>
          </label>
        );
      })}
    </div>
  );
};
