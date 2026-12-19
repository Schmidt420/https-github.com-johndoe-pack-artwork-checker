import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  Archive,
  ShieldAlert,
  Info,
} from 'lucide-react';
import type { FindingSeverity, VersionStatus } from '../types';

export const StatusBadge: React.FC<{ status: VersionStatus; compact?: boolean }> = ({
  status,
  compact,
}) => {
  const pad = compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';
  switch (status) {
    case 'READY_TO_PRINT':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 font-medium text-emerald-800 ${pad}`}
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Ready to print
        </span>
      );
    case 'IN_REVIEW':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 font-medium text-amber-800 ${pad}`}
        >
          <Clock className="h-3.5 w-3.5" />
          In review
        </span>
      );
    case 'REJECTED_TO_DESIGN':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 font-medium text-rose-800 ${pad}`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Rejected
        </span>
      );
    case 'SUPERSEDED':
      return (
        <span
          className={`inline-flex items-center gap-1 rounded-full border border-ink-200 bg-ink-100 font-medium text-ink-500 ${pad}`}
        >
          <Archive className="h-3.5 w-3.5" />
          Superseded
        </span>
      );
  }
};

export const SeverityBadge: React.FC<{ severity: FindingSeverity }> = ({ severity }) => {
  if (severity === 'CRITICAL') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-rose-800">
        <ShieldAlert className="h-3 w-3" />
        Critical
      </span>
    );
  }
  if (severity === 'MAJOR') {
    return (
      <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-900">
        <AlertTriangle className="h-3 w-3" />
        Major
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded bg-sky-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-sky-800">
      <Info className="h-3 w-3" />
      Minor
    </span>
  );
};
