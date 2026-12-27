import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

interface StatusTextProps {
  tone: 'neutral' | 'success' | 'error' | 'warning';
  label: string;
  className?: string;
}

export function StatusText({ tone, label, className = '' }: StatusTextProps) {
  if (tone === 'success') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#2A6345] ${className}`}>
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'error') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#9E2F26] ${className}`}>
        <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (tone === 'warning') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#635A50] ${className}`}>
        <ShieldAlert className="w-4 h-4 shrink-0 text-[#9A7434]" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm font-medium text-[#635A50] ${className}`}>
      <Info className="w-4 h-4 shrink-0 text-[#1E2852]" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
