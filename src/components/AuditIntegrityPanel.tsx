import React, { useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Download,
  RefreshCw,
  Bug,
  RotateCcw,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import type { AuditEvent, IntegrityCheckResult } from '../types';

interface AuditIntegrityPanelProps {
  auditLog: AuditEvent[];
  integrity: IntegrityCheckResult | null;
  onVerify: () => void;
  onSimulateTamper: () => void;
  onRestoreTamper: () => void;
  isTamperedDemo: boolean;
  onExportJson: () => void;
  filterArtworkId?: string;
}

export const AuditIntegrityPanel: React.FC<AuditIntegrityPanelProps> = ({
  auditLog,
  integrity,
  onVerify,
  onSimulateTamper,
  onRestoreTamper,
  isTamperedDemo,
  onExportJson,
  filterArtworkId,
}) => {
  const [scope, setScope] = useState<'THIS' | 'ALL'>(filterArtworkId ? 'THIS' : 'ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visibleEvents = (
    scope === 'THIS' && filterArtworkId
      ? auditLog.filter((e) => e.artworkId === filterArtworkId)
      : auditLog
  )
    .slice()
    .reverse();

  return (
    <div className="flex flex-col gap-3">
      {/* Integrity status banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
          integrity && !integrity.valid
            ? 'border-rose-300 bg-rose-50'
            : 'border-emerald-200 bg-emerald-50/80'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {integrity && !integrity.valid ? (
            <ShieldAlert className="mt-0.5 h-5 w-5 flex-shrink-0 text-rose-700" />
          ) : (
            <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-700" />
          )}
          <div>
            <p
              className={`text-sm font-semibold ${
                integrity && !integrity.valid ? 'text-rose-900' : 'text-emerald-900'
              }`}
            >
              {integrity && !integrity.valid
                ? 'TAMPER DETECTED — SHA-256 hash chain broken!'
                : `Audit chain verified · ${auditLog.length} sealed events`}
            </p>
            <p
              className={`text-xs ${
                integrity && !integrity.valid ? 'text-rose-700' : 'text-emerald-800'
              }`}
            >
              {integrity && !integrity.valid
                ? integrity.reason
                : 'Every upload, check, approval, and rejection is linked via SHA-256 prevHash → hash.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onVerify}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-800 hover:bg-ink-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Re-verify
          </button>
          {isTamperedDemo ? (
            <button
              type="button"
              onClick={onRestoreTamper}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore clean log
            </button>
          ) : (
            <button
              type="button"
              onClick={onSimulateTamper}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
              title="Quietly edits an approval record without updating hashes to prove tamper detection works"
            >
              <Bug className="h-3.5 w-3.5" />
              Test tamper check
            </button>
          )}
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-2.5 py-1.5 text-xs font-medium text-ink-800 hover:bg-ink-50"
          >
            <Download className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Filter */}
      {filterArtworkId && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1 rounded-md bg-ink-100 p-0.5">
            <button
              type="button"
              onClick={() => setScope('THIS')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                scope === 'THIS' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
              }`}
            >
              This artwork ({filterArtworkId})
            </button>
            <button
              type="button"
              onClick={() => setScope('ALL')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                scope === 'ALL' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500'
              }`}
            >
              All events ({auditLog.length})
            </button>
          </div>
        </div>
      )}

      {/* Events list */}
      <div className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1">
        {visibleEvents.map((ev) => {
          const isBroken = integrity && !integrity.valid && integrity.brokenAtIndex === ev.index;
          const isOpen = expandedId === ev.id;
          return (
            <div
              key={ev.id}
              className={`rounded-lg border px-3 py-2 text-xs transition ${
                isBroken
                  ? 'border-rose-400 bg-rose-50'
                  : 'border-ink-200/80 bg-white hover:border-ink-300'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : ev.id)}
                className="flex w-full items-start justify-between gap-2 text-left"
              >
                <div className="flex items-start gap-2">
                  {isOpen ? (
                    <ChevronDown className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-ink-400" />
                  ) : (
                    <ChevronRight className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-ink-400" />
                  )}
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[10px] font-semibold text-ink-400">
                        #{ev.index + 1}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          ev.action === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : ev.action === 'APPROVED' || ev.action === 'MARKED_READY_TO_PRINT'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ev.action === 'SUPERSEDED'
                            ? 'bg-ink-100 text-ink-600'
                            : 'bg-sky-50 text-sky-800'
                        }`}
                      >
                        {ev.action}
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-ink-700">
                        {ev.artworkId} · {ev.versionLabel}
                      </span>
                      {isBroken && (
                        <span className="rounded bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                          HASH MISMATCH
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-ink-800">{ev.summary}</p>
                    {ev.comment && (
                      <p className="mt-0.5 italic text-ink-500">“{ev.comment}”</p>
                    )}
                  </div>
                </div>
                <span className="flex-shrink-0 font-mono text-[10px] text-ink-400">
                  {new Date(ev.timestamp).toLocaleString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </button>

              {isOpen && (
                <div className="mt-2 space-y-1 rounded border border-ink-100 bg-ink-50 p-2 font-mono text-[10px] text-ink-600">
                  <div className="truncate">
                    <span className="text-ink-400">actor: </span>
                    {ev.actorName} ({ev.actorRole})
                  </div>
                  <div className="truncate">
                    <span className="text-ink-400">prev:  </span>
                    {ev.prevHash}
                  </div>
                  <div className={`truncate ${isBroken ? 'font-bold text-rose-700' : ''}`}>
                    <span className="text-ink-400">hash:  </span>
                    {ev.hash}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
