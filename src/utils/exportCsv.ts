import type { ArtworkRecord, ArtworkVersion, AuditEvent } from '../types';

function csvEscape(val: string): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSingleVersionCsv(artworkCode: string, version: ArtworkVersion): string {
  const rows: string[] = ['artwork,error_type,detail'];
  if (version.findings.length === 0) {
    rows.push(`${csvEscape(artworkCode)},NONE,No compliance issues found`);
  } else {
    for (const f of version.findings) {
      rows.push(`${csvEscape(artworkCode)},${csvEscape(f.errorType)},${csvEscape(f.detail)}`);
    }
  }
  return rows.join('\n') + '\n';
}

export function buildBatchResultsCsv(artworks: ArtworkRecord[]): string {
  const rows: string[] = ['artwork,error_type,detail'];
  const numbered = artworks
    .filter((a) => /^A\d{2}$/.test(a.displayCode))
    .sort((a, b) => a.displayCode.localeCompare(b.displayCode));

  for (const art of numbered) {
    // Export v1 (original numbered artwork A01-A12)
    const v1 = art.versions[0];
    if (!v1 || v1.findings.length === 0) {
      rows.push(`${csvEscape(art.displayCode)},NONE,No compliance issues found`);
    } else {
      for (const f of v1.findings) {
        rows.push(
          `${csvEscape(art.displayCode)},${csvEscape(f.errorType)},${csvEscape(
            `[Rule ${f.ruleId}] ${f.detail}`
          )}`
        );
      }
    }
  }
  return rows.join('\n') + '\n';
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportAuditJson(artworks: ArtworkRecord[], auditLog: AuditEvent[]) {
  const payload = {
    exportedAt: new Date().toISOString(),
    schema: 'packproof.audit.v1',
    totalArtworks: artworks.length,
    totalEvents: auditLog.length,
    artworks: artworks.map((a) => ({
      artworkId: a.artworkId,
      displayCode: a.displayCode,
      productCode: a.productCode,
      productName: a.productName,
      versions: a.versions.map((v) => ({
        versionId: v.versionId,
        label: v.label,
        status: v.status,
        uploadedBy: v.uploadedByName,
        uploadedAt: v.uploadedAt,
        findingsCount: v.findings.length,
        findings: v.findings,
        approvalSteps: v.approvalSteps,
      })),
    })),
    auditLog,
  };
  downloadTextFile(
    `packproof-audit-ledger-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8;'
  );
}
