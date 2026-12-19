import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Lock,
  Upload,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import type { ArtworkVersion, UserPersona } from '../types';
import { canUserActOnVersion, formatDuration, getActiveStep, getWaitingSince } from '../engine/workflow';

interface ApprovalTimelineProps {
  version: ArtworkVersion;
  currentUser: UserPersona;
  onApprove: (comment: string) => Promise<string | undefined>;
  onReject: (comment: string) => Promise<string | undefined>;
  onRequestNewVersion: () => void;
  onSwitchToRole?: (role: string) => void;
}

export const ApprovalTimeline: React.FC<ApprovalTimelineProps> = ({
  version,
  currentUser,
  onApprove,
  onReject,
  onRequestNewVersion,
  onSwitchToRole,
}) => {
  const [comment, setComment] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const permission = canUserActOnVersion(version, currentUser);
  const activeStep = getActiveStep(version);
  const waitingSince = getWaitingSince(version);
  const waitingElapsed = waitingSince
    ? Date.now() - new Date(waitingSince).getTime()
    : undefined;

  const totalCycleMs = version.readyToPrintAt
    ? new Date(version.readyToPrintAt).getTime() - new Date(version.uploadedAt).getTime()
    : undefined;

  const handleApprove = async () => {
    setActionError(null);
    setSubmitting(true);
    const err = await onApprove(comment);
    setSubmitting(false);
    if (err) setActionError(err);
    else setComment('');
  };

  const handleReject = async () => {
    setActionError(null);
    if (!comment.trim()) {
      setActionError('A rejection comment is required (Rule 4.2) so Design knows what to fix.');
      return;
    }
    setSubmitting(true);
    const err = await onReject(comment);
    setSubmitting(false);
    if (err) setActionError(err);
    else setComment('');
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-ink-50/70 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-brand-700" />
          <span className="text-xs font-semibold text-ink-900">
            5-Step Human Approval Workflow (Rule 4)
          </span>
        </div>
        <div className="font-mono text-[11px] text-ink-500">
          {totalCycleMs !== undefined ? (
            <span className="text-emerald-700">
              Completed in {formatDuration(totalCycleMs)}
            </span>
          ) : activeStep ? (
            <span>
              Waiting on <strong className="text-ink-900">{activeStep.roleLabel}</strong> ·{' '}
              {formatDuration(waitingElapsed)}
            </span>
          ) : version.status === 'REJECTED_TO_DESIGN' ? (
            <span className="text-rose-700">Waiting on Design for next version</span>
          ) : (
            <span>Archived (superseded)</span>
          )}
        </div>
      </div>

      {/* Stepper */}
      <ol className="relative flex flex-col gap-0">
        {version.approvalSteps.map((step, i) => {
          const isLast = i === version.approvalSteps.length - 1;
          const isApproved = step.status === 'APPROVED';
          const isRejected = step.status === 'REJECTED';
          const isWaiting = step.status === 'WAITING' && version.status === 'IN_REVIEW';

          return (
            <li key={step.order} className="relative flex gap-3 pb-4 last:pb-0">
              {!isLast && (
                <span
                  className={`absolute left-[13px] top-7 h-[calc(100%-16px)] w-px ${
                    isApproved ? 'bg-emerald-300' : isRejected ? 'bg-rose-300' : 'bg-ink-200'
                  }`}
                />
              )}

              {/* Icon */}
              <div className="relative z-10 mt-0.5 flex-shrink-0">
                {isApproved ? (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-2 ring-white">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                ) : isRejected ? (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-100 text-rose-700 ring-2 ring-white">
                    <XCircle className="h-4 w-4" />
                  </div>
                ) : isWaiting ? (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-amber-700 ring-2 ring-amber-300">
                    <Clock className="h-4 w-4" />
                  </div>
                ) : (
                  <div className="flex h-7 w-7 items-center justify-center rounded-full border border-ink-200 bg-white font-mono text-xs font-semibold text-ink-400">
                    {step.order}
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 rounded-lg border border-ink-200/80 bg-white px-3.5 py-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-semibold text-ink-400">
                      0{step.order}
                    </span>
                    <span className="text-sm font-semibold text-ink-900">{step.roleLabel}</span>
                    {isWaiting && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">
                        Up next
                      </span>
                    )}
                    {isApproved && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                        Approved
                      </span>
                    )}
                    {isRejected && (
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-rose-700">
                        Rejected
                      </span>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-ink-500">
                    {step.waitMs !== undefined
                      ? `Took ${formatDuration(step.waitMs)}`
                      : isWaiting
                      ? `Waiting ${formatDuration(waitingElapsed)}`
                      : 'Pending'}
                  </div>
                </div>

                {(step.actorName || step.decidedAt) && (
                  <p className="mt-1 text-xs text-ink-500">
                    {step.actorName && <strong className="text-ink-700">{step.actorName}</strong>}
                    {step.decidedAt && (
                      <>
                        {' · '}
                        {new Date(step.decidedAt).toLocaleString(undefined, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </>
                    )}
                  </p>
                )}

                {step.comment && (
                  <p
                    className={`mt-2 rounded-md border px-2.5 py-1.5 text-xs leading-relaxed ${
                      isRejected
                        ? 'border-rose-200 bg-rose-50 text-rose-900'
                        : 'border-ink-100 bg-ink-50 text-ink-700'
                    }`}
                  >
                    “{step.comment}”
                  </p>
                )}

                {isWaiting && !permission.allowed && currentUser.role !== step.role && onSwitchToRole && (
                  <button
                    type="button"
                    onClick={() => onSwitchToRole(step.role)}
                    className="mt-2 text-[11px] font-medium text-brand-700 hover:underline"
                  >
                    Switch persona to {step.roleLabel} to test this step →
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {/* Action box */}
      {version.status === 'IN_REVIEW' && activeStep && (
        <div
          className={`rounded-xl border p-4 ${
            permission.allowed
              ? 'border-brand-500/30 bg-brand-50/60'
              : 'border-ink-200 bg-ink-50/80'
          }`}
        >
          {permission.allowed ? (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-ink-900">
                    Your turn: Step {activeStep.order} — {activeStep.roleLabel}
                  </p>
                  <p className="text-xs text-ink-600">
                    Acting as <strong>{currentUser.name}</strong> (cannot self-approve uploaded versions).
                  </p>
                </div>
                {version.findings.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800">
                    <AlertCircle className="h-3.5 w-3.5" />
                    {version.findings.length} open automated flag{version.findings.length === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              <textarea
                value={comment}
                onChange={(e) => {
                  setComment(e.target.value);
                  if (actionError) setActionError(null);
                }}
                rows={2}
                placeholder="Add reviewer comment (optional for approval, required to reject)…"
                className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/15"
              />

              {actionError && (
                <p className="text-xs font-medium text-rose-700">{actionError}</p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-600 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {activeStep.order === 5
                    ? 'Approve & mark Ready to Print'
                    : `Approve Step ${activeStep.order}`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleReject}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Reject to Design
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 text-xs text-ink-700">
              <Lock className="mt-0.5 h-4 w-4 flex-shrink-0 text-ink-400" />
              <div>
                <p className="font-semibold text-ink-900">Action locked for {currentUser.name} ({currentUser.roleLabel})</p>
                <p className="mt-0.5 leading-relaxed text-ink-600">{permission.reason}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {version.status === 'REJECTED_TO_DESIGN' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3">
          <div>
            <p className="text-sm font-semibold text-rose-900">
              Returned to Design for revisions
            </p>
            <p className="text-xs text-rose-700">
              Uploading a new version preserves this history and restarts approvals at Step 1 (Rule 4.3).
            </p>
          </div>
          <button
            type="button"
            onClick={onRequestNewVersion}
            className="inline-flex items-center gap-1.5 rounded-lg bg-ink-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-ink-700"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload revised version
          </button>
        </div>
      )}

      {version.status === 'READY_TO_PRINT' && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
            <CheckCircle2 className="h-4 w-4" />
            Approved by all 5 human reviewers — Ready to print
          </div>
          <p className="mt-1 text-xs text-emerald-800">
            Locked in tamper-evident audit ledger. If a newer version later reaches Step 5 approval, this version will automatically be marked Superseded (Rule 4.5).
          </p>
        </div>
      )}
    </div>
  );
};
