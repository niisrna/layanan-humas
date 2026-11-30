import {
  AlertCircle,
  AlertTriangle,
  Building2,
  Car,
  CheckCircle2,
  Clock,
  HelpCircle,
  Leaf,
  MessageSquare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Wrench,
} from 'lucide-react';
import {
  ComplaintCategory,
  ComplaintStatus,
  ComplaintUrgency,
  STATUS_LABELS,
  ValidationState,
} from '../types/complaint';

interface StatusIndicatorProps {
  status: ComplaintStatus;
  validationState?: ValidationState;
}

export function StatusIndicator({
  status,
  validationState,
}: StatusIndicatorProps) {
  if (status === 'baru' && validationState === 'perlu_info') {
    return (
      <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-300 leading-snug">
        <HelpCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>Butuh informasi tambahan</span>
      </span>
    );
  }

  if (status === 'baru' && validationState === 'valid') {
    return (
      <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-blue-800 dark:text-blue-300 leading-snug">
        <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>Terverifikasi</span>
      </span>
    );
  }

  if (status === 'baru') {
    return (
      <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-slate-800 dark:text-slate-200 leading-snug">
        <ShieldAlert
          className="w-4 h-4 mt-0.5 text-blue-700 dark:text-blue-400 shrink-0"
          aria-hidden="true"
        />
        <span>Belum terverifikasi</span>
      </span>
    );
  }

  if (status === 'diproses') {
    return (
      <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-amber-800 dark:text-amber-300 leading-snug">
        <Clock className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS.diproses}</span>
      </span>
    );
  }

  if (status === 'tidak_valid') {
    return (
      <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-rose-800 dark:text-rose-300 leading-snug">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
        <span>{STATUS_LABELS.tidak_valid}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-start gap-1.5 text-sm font-semibold text-emerald-800 dark:text-emerald-300 leading-snug">
      <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
      <span>{STATUS_LABELS.selesai}</span>
    </span>
  );
}

interface UrgencyIndicatorProps {
  urgency: ComplaintUrgency;
}

export function UrgencyIndicator({ urgency }: UrgencyIndicatorProps) {
  if (urgency === 'prioritas') {
    return (
      <span className="inline-flex items-center gap-1 text-sm font-semibold text-rose-800 dark:text-rose-300 whitespace-nowrap shrink-0">
        <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>Prioritas</span>
      </span>
    );
  }

  return (
    <span className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0">
      Normal
    </span>
  );
}

interface CategoryIconProps {
  category: ComplaintCategory;
  className?: string;
}

export function CategoryIcon({
  category,
  className = 'w-4 h-4 shrink-0',
}: CategoryIconProps) {
  switch (category) {
    case 'Infrastruktur & Jalan':
      return <Wrench className={className} aria-hidden="true" />;
    case 'Pelayanan Publik':
      return <Building2 className={className} aria-hidden="true" />;
    case 'Kebersihan & Lingkungan':
      return <Leaf className={className} aria-hidden="true" />;
    case 'Lalu Lintas & Parkir':
      return <Car className={className} aria-hidden="true" />;
    case 'Administrasi Kependudukan':
      return <UserCheck className={className} aria-hidden="true" />;
    case 'Lainnya':
      return <MessageSquare className={className} aria-hidden="true" />;
  }
}
