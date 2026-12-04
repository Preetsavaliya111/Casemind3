import React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { IncidentStatus, Severity } from '../../types';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-semibold rounded-lg transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

  const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#6366F1] hover:bg-[#5558E6] text-white shadow-sm shadow-[#6366F1]/20',
    secondary: 'bg-[var(--cm-bg-elevated)] hover:bg-[var(--cm-bg-hover)] text-[var(--cm-text-primary)] border border-[var(--cm-border-strong)]',
    outline: 'bg-transparent hover:bg-[var(--cm-bg-elevated)] text-[var(--cm-text-primary)] border border-[var(--cm-border)]',
    ghost: 'bg-transparent hover:bg-[var(--cm-bg-elevated)] text-[var(--cm-text-secondary)] hover:text-[var(--cm-text-primary)]',
    danger: 'bg-[#EF4444]/15 hover:bg-[#EF4444]/25 text-[#F87171] border border-[#EF4444]/30',
  };

  const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'text-xs px-2.5 py-1.5',
    md: 'text-xs px-3.5 py-2',
    lg: 'text-sm px-4 py-2.5',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      {children}
    </button>
  );
};

export interface BadgeProps {
  variant?: 'neutral' | 'primary' | 'info' | 'success' | 'warning' | 'danger';
  className?: string;
  children: React.ReactNode;
}

export const Badge: React.FC<BadgeProps> = ({ variant = 'neutral', className = '', children }) => {
  const styles: Record<NonNullable<BadgeProps['variant']>, string> = {
    neutral: 'bg-[var(--cm-bg-elevated)] text-[var(--cm-text-secondary)] border-[var(--cm-border)]',
    primary: 'bg-[#6366F1]/15 text-[#818CF8] border-[#6366F1]/30',
    info: 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30',
    success: 'bg-[#22C55E]/15 text-[#4ADE80] border-[#22C55E]/30',
    warning: 'bg-[#F59E0B]/15 text-[#FBBF24] border-[#F59E0B]/30',
    danger: 'bg-[#EF4444]/15 text-[#F87171] border-[#EF4444]/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border ${styles[variant]} ${className}`}
    >
      {children}
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: Severity }> = ({ severity }) => {
  if (severity.startsWith('P0')) return <Badge variant="danger">{severity}</Badge>;
  if (severity.startsWith('P1')) return <Badge variant="warning">{severity}</Badge>;
  if (severity.startsWith('P2')) return <Badge variant="info">{severity}</Badge>;
  return <Badge variant="neutral">{severity}</Badge>;
};

export const StatusBadge: React.FC<{ status: IncidentStatus }> = ({ status }) => {
  const map: Record<IncidentStatus, BadgeProps['variant']> = {
    TRIAGING: 'danger',
    INVESTIGATING: 'warning',
    MITIGATING: 'primary',
    MONITORING: 'info',
    RESOLVED: 'success',
  };
  return (
    <Badge variant={map[status]}>
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          status === 'RESOLVED'
            ? 'bg-[#22C55E]'
            : status === 'TRIAGING'
            ? 'bg-[#EF4444] animate-pulse'
            : status === 'MITIGATING'
            ? 'bg-[#6366F1]'
            : status === 'MONITORING'
            ? 'bg-[#38BDF8]'
            : 'bg-[#F59E0B]'
        }`}
      />
      {status}
    </Badge>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
  elevated?: boolean;
}> = ({ children, className = '', elevated = false }) => (
  <div
    className={`${
      elevated
        ? 'bg-[var(--cm-bg-elevated)] border-[var(--cm-border-strong)]'
        : 'bg-[var(--cm-bg-card)] border-[var(--cm-border)]'
    } border rounded-xl ${className}`}
  >
    {children}
  </div>
);

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({
  className = '',
  ...props
}) => (
  <input
    className={`w-full rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-3 py-2 text-xs text-[var(--cm-text-primary)] placeholder:text-[var(--cm-text-muted)] focus:outline-none focus:border-[#6366F1] focus:ring-1 focus:ring-[#6366F1] transition-colors ${className}`}
    {...props}
  />
);

export const Select: React.FC<React.SelectHTMLAttributes<HTMLSelectElement>> = ({
  className = '',
  children,
  ...props
}) => (
  <select
    className={`rounded-lg bg-[var(--cm-bg-secondary)] border border-[var(--cm-border)] px-3 py-2 text-xs text-[var(--cm-text-primary)] focus:outline-none focus:border-[#6366F1] focus:ring-1 focus:ring-[#6366F1] transition-colors ${className}`}
    {...props}
  >
    {children}
  </select>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-6 rounded-xl border border-dashed border-[var(--cm-border-strong)] bg-[var(--cm-bg-secondary)]/50">
    <div className="w-12 h-12 rounded-xl bg-[var(--cm-bg-elevated)] border border-[var(--cm-border)] flex items-center justify-center text-[#6366F1] mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-[var(--cm-text-primary)]">{title}</h3>
    <p className="text-xs text-[var(--cm-text-secondary)] max-w-sm mt-1 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Skeleton: React.FC<{ className?: string }> = ({ className = 'h-4 w-full' }) => (
  <div className={`animate-pulse rounded-md bg-[var(--cm-bg-elevated)] ${className}`} />
);

export const ConfirmDialog: React.FC<{
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  isOpen,
  title,
  description,
  confirmLabel = 'Confirm Action',
  danger = true,
  onConfirm,
  onCancel,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[var(--cm-bg-card)] border border-[var(--cm-border-strong)] rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                danger ? 'bg-[#EF4444]/15 text-[#F87171]' : 'bg-[#6366F1]/15 text-[#818CF8]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--cm-text-primary)]">{title}</h3>
              <p className="text-xs text-[var(--cm-text-secondary)] mt-1 leading-relaxed">{description}</p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="text-[var(--cm-text-muted)] hover:text-[var(--cm-text-primary)] p-1 rounded-lg"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--cm-border)]">
          <Button variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
};
