import type { AuditAction, AuditEvent, IntegrityCheckResult, RoleId } from '../types';

const GENESIS_HASH = '0000000000000000000000000000000000000000000000000000000000000000';

/**
 * Pure-JS fallback SHA-256? No — modern browsers & Node 20+ all provide crypto.subtle.
 * For instant deterministic hashing in both sync seeding and async verification,
 * we provide an async Web Crypto SHA-256 digest.
 */
export async function sha256Hex(message: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function canonicalEventPayload(event: Omit<AuditEvent, 'hash'>): string {
  return JSON.stringify({
    index: event.index,
    id: event.id,
    timestamp: event.timestamp,
    artworkId: event.artworkId,
    versionId: event.versionId,
    versionLabel: event.versionLabel,
    action: event.action,
    actorId: event.actorId,
    actorName: event.actorName,
    actorRole: event.actorRole,
    stepOrder: event.stepOrder ?? null,
    comment: event.comment ?? null,
    summary: event.summary,
    prevHash: event.prevHash,
  });
}

export interface NewAuditEventInput {
  artworkId: string;
  versionId: string;
  versionLabel: string;
  action: AuditAction;
  actorId: string;
  actorName: string;
  actorRole: RoleId | 'SYSTEM';
  stepOrder?: number;
  comment?: string;
  summary: string;
  timestamp?: string;
}

export async function appendAuditEvent(
  chain: AuditEvent[],
  input: NewAuditEventInput
): Promise<AuditEvent[]> {
  const prevHash = chain.length > 0 ? chain[chain.length - 1].hash : GENESIS_HASH;
  const index = chain.length;
  const timestamp = input.timestamp ?? new Date().toISOString();
  const partial: Omit<AuditEvent, 'hash'> = {
    index,
    id: `evt-${String(index + 1).padStart(4, '0')}`,
    timestamp,
    artworkId: input.artworkId,
    versionId: input.versionId,
    versionLabel: input.versionLabel,
    action: input.action,
    actorId: input.actorId,
    actorName: input.actorName,
    actorRole: input.actorRole,
    stepOrder: input.stepOrder,
    comment: input.comment,
    summary: input.summary,
    prevHash,
  };
  const hash = await sha256Hex(canonicalEventPayload(partial));
  return [...chain, { ...partial, hash }];
}

export async function buildAuditChain(inputs: NewAuditEventInput[]): Promise<AuditEvent[]> {
  let chain: AuditEvent[] = [];
  for (const input of inputs) {
    chain = await appendAuditEvent(chain, input);
  }
  return chain;
}

export async function verifyAuditChain(chain: AuditEvent[]): Promise<IntegrityCheckResult> {
  const checkedAt = new Date().toISOString();
  for (let i = 0; i < chain.length; i++) {
    const event = chain[i];
    const expectedPrev = i === 0 ? GENESIS_HASH : chain[i - 1].hash;
    if (event.prevHash !== expectedPrev) {
      return {
        valid: false,
        totalEvents: chain.length,
        checkedAt,
        brokenAtIndex: i,
        reason: `Broken hash link at event #${i + 1} (${event.id}): prevHash does not match previous event's digest.`,
      };
    }
    const { hash, ...rest } = event;
    const recomputed = await sha256Hex(canonicalEventPayload(rest));
    if (recomputed !== hash) {
      return {
        valid: false,
        totalEvents: chain.length,
        checkedAt,
        brokenAtIndex: i,
        reason: `Payload tampered at event #${i + 1} (${event.id}): stored SHA-256 digest does not match recomputed content.`,
      };
    }
  }
  return {
    valid: true,
    totalEvents: chain.length,
    checkedAt,
  };
}
