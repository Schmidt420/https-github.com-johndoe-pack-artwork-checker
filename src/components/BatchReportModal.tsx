import React from 'react';
import { X, Download, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { ArtworkRecord } from '../types';
import { buildBatchResultsCsv, downloadTextFile } from '../utils/exportCsv';

interface BatchReportModalProps {
  open: boolean;
  onClose: () => void;
  artworks: ArtworkRecord[];
}

export const BatchReportModal: React.FC<BatchReportModalProps> = ({
  open,
  onClose,
  artworks,
}) => {
  if (!open) return null;

  const numbered = artworks
    .filter((a) => /^A\d{2}$/.test(a.displayCode))
    .sort((a, b) => a.displayCode.localeCompare(b.displayCode));

  const rows: Array<{
    artwork: string;
    productName: string;
    errorType: string;
    ruleId?: string;
    detail: string;
  }> = [];

  let cleanCount = 0;
  let flaggedCount = 0;

  for (const art of numbered) {
    const v1 = art.versions[0];
    if (!v1 || v1.findings.length === 0) {
      cleanCount += 1;
      rows.push({
        artwork: art.displayCode,
        productName: art.productName,
        errorType: 'NONE',
        detail: 'No compliance issues found',
      });
    } else {
      flaggedCount += 1;
      for (const f of v1.findings) {
        rows.push({
          artwork: art.displayCode,
          productName: art.productName,
          errorType: f.errorType,
          ruleId: f.ruleId,
          detail: f.detail,
        });
      }
    }
  }

  const handleDownload = () => {
    const csv = buildBatchResultsCsv(artworks);
    downloadTextFile('check_results.csv', csv);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink-900">
              Batch Check Report (A01–A12)
            </h2>
            <p className="mt-0.5 font-mono text-xs text-ink-500">
              Matches required schema: artwork,error_type,detail
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-600"
            >
              <Download className="h-3.5 w-3.5" />
              Export check_results.csv
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-900"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 border-b border-ink-100 bg-ink-50/70 px-6 py-3">
          <div className="rounded-lg border border-ink-200 bg-white px-3.5 py-2">
            <p className="text-[11px] font-medium text-ink-500">Checked artworks</p>
            <p className="mt-0.5 text-lg font-semibold text-ink-900">{numbered.length}</p>
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3.5 py-2">
            <p className="text-[11px] font-medium text-emerald-700">Clean (NONE)</p>
            <p className="mt-0.5 text-lg font-semibold text-emerald-900">{cleanCount}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/60 px-3.5 py-2">
            <p className="text-[11px] font-medium text-rose-700">Flagged with errors</p>
            <p className="mt-0.5 text-lg font-semibold text-rose-900">
              {flaggedCount}{' '}
              <span className="font-mono text-xs font-normal text-rose-700">
                ({rows.filter((r) => r.errorType !== 'NONE').length} findings)
              </span>
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-auto px-6 py-4">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-ink-200 text-[11px] font-semibold uppercase tracking-wide text-ink-500">
                <th className="py-2 pr-3">Artwork</th>
                <th className="py-2 pr-3">Rule</th>
                <th className="py-2 pr-3">error_type</th>
                <th className="py-2">detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-ink-50/80">
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    <span className="font-mono font-semibold text-ink-900">{r.artwork}</span>
                    <span className="block text-[10px] text-ink-400">{r.productName}</span>
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3 font-mono text-ink-600">
                    {r.ruleId ? `Rule ${r.ruleId}` : '—'}
                  </td>
                  <td className="whitespace-nowrap py-2.5 pr-3">
                    {r.errorType === 'NONE' ? (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> NONE
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800">
                        <AlertTriangle className="h-3 w-3" /> {r.errorType}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 text-ink-700">{r.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
