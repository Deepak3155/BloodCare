import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../utils/cn';

export const Breadcrumb = ({ items = [], className }) => {
  if (!items || items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-xs font-semibold text-[#64748B]", className)}>
      <ol className="inline-flex items-center space-x-1.5 sm:space-x-2">
        <li className="inline-flex items-center">
          <Link to="/" className="inline-flex items-center text-[#64748B] hover:text-[#0D9488] transition-colors">
            <Home className="h-3.5 w-3.5 mr-1" />
            <span className="sr-only sm:not-sr-only">Home</span>
          </Link>
        </li>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={item.label || index} className="inline-flex items-center">
              <ChevronRight className="h-3.5 w-3.5 text-[#E2E8F0] mx-1 shrink-0" />
              {isLast || !item.href ? (
                <span className="font-bold text-[#172B4D] truncate max-w-[200px]" aria-current={isLast ? 'page' : undefined}>
                  {item.label}
                </span>
              ) : (
                <Link to={item.href} className="text-[#64748B] hover:text-[#0D9488] transition-colors truncate max-w-[200px]">
                  {item.label}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
