import type {
  ApprovalStepOrder,
  ApprovalStepRecord,
  ArtworkRecord,
  ArtworkVersion,
  AuditEvent,
  RoleId,
  UserPersona,
} from '../types';
import { appendAuditEvent } from './auditChain';

export const APPROVAL_STEPS: Array<{
  order: ApprovalStepOrder;
  role: Exclude<RoleId, 'DESIGNER'>;
  roleLabel: string;
}> = [
  { order: 1, role: 'DESIGN_LEAD', roleLabel: 'Design Lead' },
  { order: 2, role: 'BRAND_MANAGER', roleLabel: 'Brand Manager' },
  { order: 3, role: 'REGULATORY', roleLabel: 'Regulatory' },
  { order: 4, role: 'QUALITY', roleLabel: 'Quality' },
  { order: 5, role: 'PRINT_VENDOR', roleLabel: 'Print Vendor' },
];

export function createInitialApprovalSteps(): ApprovalStepRecord[] {
  return APPROVAL_STEPS.map((s) => ({
    order: s.order,
    role: s.role,
    roleLabel: s.roleLabel,
    status: s.order === 1 ? 'WAITING' : 'PENDING',
  }));
}

export function getActiveStep(version: ArtworkVersion): ApprovalStepRecord | undefined {
  if (version.status !== 'IN_REVIEW') return undefined;
  return version.approvalSteps.find((s) => s.status === 'WAITING');
}

export interface PermissionCheck {
  allowed: boolean;
  reason?: string;
}

/**
 * Enforces Rule 4 workflow permissions strictly in logic (not just UI).
 */
export function canUserActOnVersion(
  version: ArtworkVersion,
  user: UserPersona
): PermissionCheck {
  if (version.status === 'READY_TO_PRINT') {
    return { allowed: false, reason: 'This version is already approved and Ready to Print.' };
  }
  if (version.status === 'SUPERSEDED') {
    return { allowed: false, reason: 'This version has been superseded by a newer version.' };
  }
  if (version.status === 'REJECTED_TO_DESIGN') {
    return {
      allowed: false,
      reason: 'Rejected and sent back to Design. Upload a new version to restart approvals from Step 1 (Rule 4.3).',
    };
  }

  const active = getActiveStep(version);
  if (!active) {
    return { allowed: false, reason: 'No active approval step waiting.' };
  }

  // Rule 4.4: Uploader cannot approve their own version
  if (user.id === version.uploadedBy) {
    return {
      allowed: false,
      reason: `Self-approval blocked (Rule 4.4): ${user.name} uploaded ${version.label} and cannot approve it.`,
    };
  }

  if (user.role !== active.role) {
    return {
      allowed: false,
      reason: `Waiting on Step ${active.order}: ${active.roleLabel} (Rule 4.1 — approvals must happen in order).`,
    };
  }

  return { allowed: true };
}

export function formatDuration(ms: number | undefined): string {
  if (ms === undefined || Number.isNaN(ms) || ms < 0) return '—';
  const totalSec = Math.floor(ms / 1000);
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  if (totalMin < 60) return `${totalMin}m ${totalSec % 60}s`;
  const totalHr = Math.floor(totalMin / 60);
  if (totalHr < 24) return `${totalHr}h ${totalMin % 60}m`;
  const days = Math.floor(totalHr / 24);
  return `${days}d ${totalHr % 24}h`;
}

export function getWaitingSince(version: ArtworkVersion): string | undefined {
  if (version.status !== 'IN_REVIEW') return undefined;
  const approvedSteps = version.approvalSteps.filter((s) => s.status === 'APPROVED' && s.decidedAt);
  if (approvedSteps.length === 0) return version.uploadedAt;
  return approvedSteps[approvedSteps.length - 1].decidedAt;
}

export interface WorkflowMutationResult {
  artwork: ArtworkRecord;
  auditLog: AuditEvent[];
  error?: string;
}

export async function approveActiveStep(
  artwork: ArtworkRecord,
  versionId: string,
  user: UserPersona,
  comment: string,
  auditLog: AuditEvent[]
): Promise<WorkflowMutationResult> {
  const version = artwork.versions.find((v) => v.versionId === versionId);
  if (!version) {
    return { artwork, auditLog, error: 'Version not found.' };
  }
  const perm = canUserActOnVersion(version, user);
  if (!perm.allowed) {
    return { artwork, auditLog, error: perm.reason };
  }
  const active = getActiveStep(version)!;
  const nowIso = new Date().toISOString();
  const waitFrom = getWaitingSince(version) ?? version.uploadedAt;
  const waitMs = Math.max(0, new Date(nowIso).getTime() - new Date(waitFrom).getTime());

  const isFinalStep = active.order === 5;
  let updatedLog = auditLog;
  const supersededIds: string[] = [];

  const updatedVersions: ArtworkVersion[] = artwork.versions.map((v) => {
    if (v.versionId !== versionId) {
      // Rule 4.5: Only one version can be "ready to print" at a time
      if (isFinalStep && v.status === 'READY_TO_PRINT') {
        supersededIds.push(v.versionId);
        return {
          ...v,
          status: 'SUPERSEDED',
          supersededByVersionId: versionId,
          currentWaitingRole: undefined,
        };
      }
      return v;
    }

    const updatedSteps = v.approvalSteps.map((s) => {
      if (s.order === active.order) {
        return {
          ...s,
          status: 'APPROVED' as const,
          actorId: user.id,
          actorName: user.name,
          decidedAt: nowIso,
          comment: comment.trim() || undefined,
          waitMs,
        };
      }
      if (s.order === active.order + 1) {
        return { ...s, status: 'WAITING' as const };
      }
      return s;
    });

    const nextStep = updatedSteps.find((s) => s.status === 'WAITING');
    return {
      ...v,
      approvalSteps: updatedSteps,
      status: isFinalStep ? ('READY_TO_PRINT' as const) : ('IN_REVIEW' as const),
      currentWaitingRole: isFinalStep ? undefined : nextStep?.role,
      readyToPrintAt: isFinalStep ? nowIso : v.readyToPrintAt,
    };
  });

  updatedLog = await appendAuditEvent(updatedLog, {
    artworkId: artwork.artworkId,
    versionId: version.versionId,
    versionLabel: version.label,
    action: 'APPROVED',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    stepOrder: active.order,
    comment: comment.trim() || undefined,
    summary: `Step ${active.order} (${active.roleLabel}) approved by ${user.name} after ${formatDuration(waitMs)}`,
    timestamp: nowIso,
  });

  if (isFinalStep) {
    updatedLog = await appendAuditEvent(updatedLog, {
      artworkId: artwork.artworkId,
      versionId: version.versionId,
      versionLabel: version.label,
      action: 'MARKED_READY_TO_PRINT',
      actorId: 'system',
      actorName: 'PackProof Workflow',
      actorRole: 'SYSTEM',
      summary: `All 5 human approvals complete — ${version.label} marked READY TO PRINT`,
      timestamp: new Date(new Date(nowIso).getTime() + 1).toISOString(),
    });
  }

  for (const supId of supersededIds) {
    const oldV = artwork.versions.find((x) => x.versionId === supId);
    if (oldV) {
      updatedLog = await appendAuditEvent(updatedLog, {
        artworkId: artwork.artworkId,
        versionId: oldV.versionId,
        versionLabel: oldV.label,
        action: 'SUPERSEDED',
        actorId: 'system',
        actorName: 'PackProof Workflow',
        actorRole: 'SYSTEM',
        summary: `${oldV.label} automatically superseded by ${version.label} (Rule 4.5: only one version Ready to Print)`,
        timestamp: new Date(new Date(nowIso).getTime() + 2).toISOString(),
      });
    }
  }

  return {
    artwork: { ...artwork, versions: updatedVersions },
    auditLog: updatedLog,
  };
}

export async function rejectActiveStep(
  artwork: ArtworkRecord,
  versionId: string,
  user: UserPersona,
  comment: string,
  auditLog: AuditEvent[]
): Promise<WorkflowMutationResult> {
  if (!comment.trim()) {
    return {
      artwork,
      auditLog,
      error: 'A rejection comment is required (Rule 4.2). Explain what needs to be fixed.',
    };
  }
  const version = artwork.versions.find((v) => v.versionId === versionId);
  if (!version) {
    return { artwork, auditLog, error: 'Version not found.' };
  }
  const perm = canUserActOnVersion(version, user);
  if (!perm.allowed) {
    return { artwork, auditLog, error: perm.reason };
  }
  const active = getActiveStep(version)!;
  const nowIso = new Date().toISOString();
  const waitFrom = getWaitingSince(version) ?? version.uploadedAt;
  const waitMs = Math.max(0, new Date(nowIso).getTime() - new Date(waitFrom).getTime());

  const updatedVersions: ArtworkVersion[] = artwork.versions.map((v) => {
    if (v.versionId !== versionId) return v;
    const updatedSteps = v.approvalSteps.map((s) => {
      if (s.order === active.order) {
        return {
          ...s,
          status: 'REJECTED' as const,
          actorId: user.id,
          actorName: user.name,
          decidedAt: nowIso,
          comment: comment.trim(),
          waitMs,
        };
      }
      return s;
    });
    return {
      ...v,
      approvalSteps: updatedSteps,
      status: 'REJECTED_TO_DESIGN' as const,
      currentWaitingRole: 'DESIGNER' as const,
    };
  });

  const updatedLog = await appendAuditEvent(auditLog, {
    artworkId: artwork.artworkId,
    versionId: version.versionId,
    versionLabel: version.label,
    action: 'REJECTED',
    actorId: user.id,
    actorName: user.name,
    actorRole: user.role,
    stepOrder: active.order,
    comment: comment.trim(),
    summary: `Step ${active.order} (${active.roleLabel}) rejected by ${user.name} — returned to Design`,
    timestamp: nowIso,
  });

  return {
    artwork: { ...artwork, versions: updatedVersions },
    auditLog: updatedLog,
  };
}
