'use client';
import { forwardRef } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-surface-raised text-text border border-border hover:border-border-input',
  ghost: 'bg-transparent text-text hover:bg-surface-raised',
  danger: 'bg-danger text-on-danger hover:opacity-90',
};
const sizes: Record<Size, string> = { sm: 'min-h-9 px-3 text-sm', md: 'min-h-10 px-4 text-base', lg: 'min-h-11 px-5 text-lg' };

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, className = '', children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-semibold transition-colors duration-fast ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
});

export function IconButton({ label, className = '', children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-text hover:bg-surface-raised transition-colors duration-fast ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm text-text-muted">
      <span className="mb-1 block">{label}</span>
      {children}
      {error && <span className="mt-1 block text-danger">{error}</span>}
    </label>
  );
}

export const inputClass =
  'min-h-11 w-full rounded-md border border-border-input bg-surface px-3 text-base text-text placeholder:text-text-muted';

export function Modal({ title, onClose, children, locked }: { title: string; onClose: () => void; children: React.ReactNode; locked?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4" onKeyDown={(e) => e.key === 'Escape' && !locked && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="max-h-[92dvh] w-full max-w-md overflow-auto overscroll-contain rounded-lg border border-border bg-surface-raised p-5 shadow-pop sm:p-6">
        <h2 className="mb-4 text-xl">{title}</h2>
        {children}
      </div>
    </div>
  );
}

export function Progress({ value, tone = 'accent' }: { value: number; tone?: 'accent' | 'success' | 'danger' }) {
  const fill = tone === 'success' ? 'bg-success' : tone === 'danger' ? 'bg-danger' : 'bg-accent';
  return (
    <div>
      <div role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-pill bg-border">
        <div className={`h-full ${fill} transition-all duration-base`} style={{ width: `${value}%` }} />
      </div>
      <p className="mt-2 text-sm text-text-muted">{value}%</p>
    </div>
  );
}
