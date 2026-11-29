import React from 'react';
import { getInitials } from '../../lib/utils';

export const PageHeader: React.FC<{
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  eyebrow?: React.ReactNode;
}> = ({ title, description, actions, eyebrow }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow && <div className="mb-2">{eyebrow}</div>}
      <h1 className="text-[22px] font-semibold leading-8 tracking-tight text-ink sm:text-2xl">{title}</h1>
      {description && <p className="mt-1 text-sm text-muted">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
  </div>
);

export type StatTone = 'brand' | 'blue' | 'amber' | 'green' | 'red' | 'violet' | 'slate';

const statTones: Record<StatTone, string> = {
  brand: 'bg-brand-soft text-brand',
  blue: 'bg-sky-50 text-sky-600',
  amber: 'bg-amber-50 text-amber-600',
  green: 'bg-emerald-50 text-emerald-600',
  red: 'bg-red-50 text-red-600',
  violet: 'bg-violet-50 text-violet-600',
  slate: 'bg-slate-100 text-slate-600',
};

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  icon: React.ReactNode;
  tone?: StatTone;
  hint?: React.ReactNode;
}> = ({ label, value, icon, tone = 'brand', hint }) => (
  <div className="card flex items-start justify-between gap-3 p-5">
    <div className="min-w-0">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-1.5 text-[28px] font-semibold leading-none tracking-tight text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-2 text-xs text-muted">{hint}</p>}
    </div>
    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${statTones[tone]} [&>svg]:h-5 [&>svg]:w-5`}>
      {icon}
    </span>
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon, title, description, action, className = '' }) => (
  <div className={`flex flex-col items-center justify-center px-6 py-14 text-center ${className}`}>
    <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-hover text-faint [&>svg]:h-6 [&>svg]:w-6">
      {icon}
    </span>
    <p className="text-sm font-semibold text-ink">{title}</p>
    {description && <p className="mt-1 max-w-sm text-sm text-muted">{description}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const PageLoader: React.FC<{ label?: string }> = ({ label = 'Loading' }) => (
  <div className="flex h-72 items-center justify-center text-brand" role="status" aria-label={label}>
    <span className="spinner h-6 w-6" />
  </div>
);

const avatarPalette = ['#4f46e5', '#0891b2', '#059669', '#d97706', '#db2777', '#7c3aed', '#2563eb', '#dc2626'];

export const Avatar: React.FC<{ name?: string; size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  name,
  size = 'md',
  className = '',
}) => {
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' };
  const hash = [...(name || '')].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  const color = avatarPalette[hash % avatarPalette.length];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${sizes[size]} ${className}`}
      style={{ backgroundColor: color }}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
};
