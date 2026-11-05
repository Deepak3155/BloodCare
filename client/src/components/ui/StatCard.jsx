import React from 'react';
import { Card, CardContent } from './Card';
import { cn } from '../../utils/cn';

export const StatCard = ({ title, value, icon: Icon, description, trend, trendValue, color = 'teal', className }) => {
  const colorMap = {
    navy: 'bg-[#142B4A]/10 text-[#142B4A]',
    teal: 'bg-[#0D9488]/10 text-[#0D9488]',
    coral: 'bg-[#F06464]/10 text-[#F06464]',
    red: 'bg-[#F06464]/10 text-[#F06464]',
    blue: 'bg-[#142B4A]/10 text-[#142B4A]',
    green: 'bg-[#0D9488]/10 text-[#0D9488]',
    yellow: 'bg-amber-50 text-amber-600',
    purple: 'bg-indigo-50 text-indigo-600',
    gray: 'bg-slate-100 text-[#64748B]',
  };

  return (
    <Card className={cn("transition-all duration-200 hover:-translate-y-0.5", className)}>
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider mb-1">{title}</p>
            <h4 className="text-3xl font-bold text-[#172B4D] tracking-tight">{value}</h4>
          </div>
          {Icon && (
            <div className={cn("p-3.5 rounded-2xl flex items-center justify-center shrink-0 shadow-sm", colorMap[color] || colorMap.teal)}>
              <Icon className="h-6 w-6" />
            </div>
          )}
        </div>
        {(description || trend) && (
          <div className="mt-4 flex items-center text-xs font-semibold text-[#64748B]">
            {trend && (
              <span className={cn("inline-flex items-center px-1.5 py-0.5 rounded font-bold mr-2", trend === 'up' ? 'bg-emerald-50 text-emerald-700' : 'bg-[#F06464]/10 text-[#F06464]')}>
                {trend === 'up' ? '↑' : '↓'} {trendValue}
              </span>
            )}
            <span>{description}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
