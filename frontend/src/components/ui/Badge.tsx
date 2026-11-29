import React from 'react';
import { AlarmClock } from 'lucide-react';
import { ComplaintStatus } from '../../types';
import { STATUS_META } from '../../lib/utils';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-hover text-ink-2',
  brand: 'bg-brand-soft text-brand-ink',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
  icon?: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ tone = 'neutral', dot, icon, className = '', children, ...props }) => (
  <span className={`badge ${toneClasses[tone]} ${className} [&>svg]:h-3 [&>svg]:w-3`} {...props}>
    {dot && <span className="badge-dot" aria-hidden="true" />}
    {icon}
    {children}
  </span>
);

export const StatusBadge: React.FC<{ status: ComplaintStatus; className?: string }> = ({ status, className = '' }) => {
  const meta = STATUS_META[status] ?? { label: status, color: '#475467', bg: '#f2f4f7' };
  return (
    <span className={`badge ${className}`} style={{ color: meta.color, backgroundColor: meta.bg }}>
      <span className="badge-dot" aria-hidden="true" />
      {meta.label}
    </span>
  );
};

export const OverdueBadge: React.FC<{ className?: string }> = ({ className = '' }) => (
  <Badge tone="danger" className={className} icon={<AlarmClock aria-hidden="true" />}>
    Overdue
  </Badge>
);
