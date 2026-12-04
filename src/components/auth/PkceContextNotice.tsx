import { ExternalLink, ShieldAlert } from 'lucide-react';
import { getPkceContextDiagnostics } from '@/src/utils/authRedirect';

interface PkceContextNoticeProps {
  path: '/signup' | '/forgot-password' | '/verify-email';
}

export function PkceContextNotice({ path }: PkceContextNoticeProps) {
  const { isEmbeddedIframe, isPreviewOriginMismatch, targetOrigin } =
    getPkceContextDiagnostics();

  if (!isEmbeddedIframe && !isPreviewOriginMismatch) {
    return null;
  }

  const targetUrl = `${targetOrigin}${path}`;

  return (
    <div
      role="status"
      className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-left text-xs text-amber-950"
    >
      <div className="flex items-start gap-2">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="space-y-1.5">
          <p className="font-semibold">
            {isPreviewOriginMismatch
              ? 'Open the published CampusTrade URL before requesting this email'
              : 'Open this page in a standalone browser tab'}
          </p>
          <p className="leading-relaxed text-amber-900">
            Email verification and password reset links redirect to{' '}
            <span className="font-mono font-medium">{targetOrigin}/auth/callback</span>. Browser
            security keeps the PKCE verifier in the same site and standalone browser tab where you
            submitted the form.
          </p>
          <a
            href={targetUrl}
            target="_top"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-emerald-900 underline"
          >
            Open {targetOrigin}
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  );
}
