import { BadgeCheck } from 'lucide-react';
import type { VerificationStatus } from '@/src/types/database';

interface VerifiedBadgeProps {
  status?: VerificationStatus | null;
  showLabel?: boolean;
}

export function VerifiedBadge({ status, showLabel = true }: VerifiedBadgeProps) {
  if (status !== 'verified') return null;

  return (
    <span
      title="Verified Student"
      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800"
    >
      <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
      {showLabel && <span>Verified</span>}
    </span>
  );
}
