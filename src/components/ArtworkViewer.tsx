import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Columns2,
  ScanSearch,
  ZoomIn,
  ZoomOut,
  CheckCircle2,
  Loader2,
} from 'lucide-react';
import type { ArtworkVersion, RuleFinding } from '../types';

interface ArtworkViewerProps {
  version: ArtworkVersion;
  compareVersion?: ArtworkVersion;
  selectedFindingId: string | null;
  onSelectFinding: (id: string | null) => void;
  onRescanOcr: () => void;
  scanning: boolean;
  scanStage?: string;
  scanProgress?: number;
}

export const ArtworkViewer: React.FC<ArtworkViewerProps> = ({
  version,
  compareVersion,
  selectedFindingId,
  onSelectFinding,
  onRescanOcr,
  scanning,
  scanStage,
  scanProgress = 0,
}) => {
  const [showPins, setShowPins] = useState(true);
  const [panelMode, setPanelMode] = useState<'BOTH' | 'FRONT' | 'BACK'>('BOTH');
  const [compareMode, setCompareMode] = useState(false);

  const visibleFindings = version.findings.filter((f) => Boolean(f.bbox));

  const renderPanelImage = (
    v: ArtworkVersion,
    findings: RuleFinding[],
    showOverlay: boolean
  ) => (
    <div className="relative overflow-hidden rounded-lg border border-ink-200 bg-white">
      <div
        className="relative overflow-hidden"
        style={{
          aspectRatio: panelMode === 'BOTH' ? '1204 / 956' : '602 / 956',
        }}
      >
        <img
          src={v.imageUrl}
          alt={`${v.fileName}`}
          className="h-full max-w-none select-none object-cover transition-transform duration-200"
          style={
            panelMode === 'BOTH'
              ? { width: '100%', height: '100%', objectFit: 'contain' }
              : panelMode === 'FRONT'
              ? { width: '200%', height: '100%', objectPosition: 'left center', transform: 'translateX(0)' }
              : { width: '200%', height: '100%', transform: 'translateX(-50%)' }
          }
        />

        {/* Highlight bounding boxes */}
        {showOverlay &&
          panelMode === 'BOTH' &&
          findings.map((f, idx) => {
            if (!f.bbox) return null;
            const isSelected = selectedFindingId === f.id;
            const isCrit = f.severity === 'CRITICAL';
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onSelectFinding(isSelected ? null : f.id)}
                title={`Rule ${f.ruleId}: ${f.detail}`}
                style={{
                  left: `${f.bbox.x}%`,
                  top: `${f.bbox.y}%`,
                  width: `${f.bbox.w}%`,
                  height: `${f.bbox.h}%`,
                }}
                className={`absolute rounded-sm border-2 transition-all ${
                  isSelected
                    ? isCrit
                      ? 'border-rose-600 bg-rose-500/20 shadow-md ring-2 ring-rose-400'
                      : 'border-amber-600 bg-amber-500/20 shadow-md ring-2 ring-amber-400'
                    : isCrit
                    ? 'border-rose-500/75 bg-rose-500/10 hover:bg-rose-500/20'
                    : 'border-amber-500/75 bg-amber-500/10 hover:bg-amber-500/20'
                }`}
              >
                <span
                  className={`absolute -left-2.5 -top-2.5 flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] font-bold text-white shadow ${
                    isCrit ? 'bg-rose-600' : 'bg-amber-600'
                  }`}
                >
                  {idx + 1}
                </span>
              </button>
            );
          })}

        {scanning && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-ink-950/60 backdrop-blur-[2px]">
            <Loader2 className="h-7 w-7 animate-spin text-white" />
            <div className="text-center text-white">
              <p className="text-sm font-semibold">{scanStage || 'Running Tesseract.js OCR…'}</p>
              <p className="mt-0.5 font-mono text-xs text-white/80">
                {Math.round(scanProgress * 100)}% complete
              </p>
            </div>
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-white/25">
              <div
                className="h-full rounded-full bg-emerald-400 transition-all duration-150"
                style={{ width: `${Math.max(4, Math.round(scanProgress * 100))}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-200 bg-white px-3 py-2">
        <div className="flex items-center gap-1 rounded-md bg-ink-50 p-0.5">
          {(['BOTH', 'FRONT', 'BACK'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPanelMode(m)}
              className={`rounded px-2.5 py-1 text-xs font-medium transition ${
                panelMode === m
                  ? 'bg-white text-ink-900 shadow-sm'
                  : 'text-ink-500 hover:text-ink-900'
              }`}
            >
              {m === 'BOTH' ? 'Both panels' : m === 'FRONT' ? 'Front' : 'Back'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPins((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              showPins
                ? 'border-brand-500/30 bg-brand-50 text-brand-700'
                : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
            }`}
          >
            {showPins ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {showPins ? `Pins (${visibleFindings.length})` : 'Show pins'}
          </button>

          {compareVersion && (
            <button
              type="button"
              onClick={() => {
                setCompareMode((c) => !c);
                setPanelMode('BOTH');
              }}
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                compareMode
                  ? 'border-brand-600 bg-brand-700 text-white'
                  : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Compare with {compareVersion.label}
            </button>
          )}

          <button
            type="button"
            onClick={onRescanOcr}
            disabled={scanning}
            className="inline-flex items-center gap-1.5 rounded-md border border-ink-200 bg-white px-2.5 py-1 text-xs font-medium text-ink-700 transition hover:bg-ink-50 disabled:opacity-50"
            title="Run live in-browser Tesseract.js OCR + rule engine on this artwork image"
          >
            <ScanSearch className="h-3.5 w-3.5" />
            Live OCR scan
          </button>
        </div>
      </div>

      {/* Image display */}
      {compareMode && compareVersion ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-ink-700">
                Previous: {compareVersion.label} ({compareVersion.fileName})
              </span>
              <span className="font-mono text-[11px] text-rose-700">
                {compareVersion.findings.length} issue{compareVersion.findings.length === 1 ? '' : 's'}
              </span>
            </div>
            {renderPanelImage(compareVersion, compareVersion.findings, showPins)}
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-ink-900">
                Selected: {version.label} ({version.fileName})
              </span>
              <span
                className={`font-mono text-[11px] ${
                  version.findings.length === 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {version.findings.length === 0
                  ? '0 issues — clean'
                  : `${version.findings.length} issue${version.findings.length === 1 ? '' : 's'}`}
              </span>
            </div>
            {renderPanelImage(version, version.findings, showPins)}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {renderPanelImage(version, version.findings, showPins)}
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-ink-500">
            <span className="font-mono">{version.fileName}</span>
            <div className="flex items-center gap-3">
              {version.ocrSummary && (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  {version.ocrSummary.engine === 'tesseract.js'
                    ? `Live Tesseract.js OCR (${(version.ocrSummary.durationMs / 1000).toFixed(1)}s, ${version.ocrSummary.meanConfidence}% conf)`
                    : `Pre-verified OCR baseline · click "Live OCR scan" to re-run`}
                </span>
              )}
              {panelMode !== 'BOTH' && (
                <button
                  type="button"
                  onClick={() => setPanelMode('BOTH')}
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  <ZoomOut className="h-3 w-3" /> Reset zoom
                </button>
              )}
              {panelMode === 'BOTH' && (
                <button
                  type="button"
                  onClick={() => setPanelMode('BACK')}
                  className="inline-flex items-center gap-1 text-brand-700 hover:underline"
                >
                  <ZoomIn className="h-3 w-3" /> Zoom back panel
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
