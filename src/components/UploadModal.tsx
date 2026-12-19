import React, { useRef, useState } from 'react';
import {
  X,
  UploadCloud,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import type {
  ArtworkRecord,
  CheckerSettings,
  OcrSummary,
  ProductMaster,
  RuleFinding,
  UserPersona,
} from '../types';
import { analyzeArtworkImage } from '../engine/ocrChecker';
import { SeverityBadge } from './StatusBadge';

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  products: ProductMaster[];
  personas: UserPersona[];
  currentUser: UserPersona;
  existingArtwork?: ArtworkRecord | null;
  settings: CheckerSettings;
  onCommitUpload: (payload: {
    mode: 'NEW_ARTWORK' | 'NEW_VERSION';
    targetArtworkId?: string;
    displayCode: string;
    product: ProductMaster;
    fileName: string;
    imageUrl: string;
    uploader: UserPersona;
    uploadNote: string;
    findings: RuleFinding[];
    ocrSummary: OcrSummary;
  }) => Promise<void>;
}

export const UploadModal: React.FC<UploadModalProps> = ({
  open,
  onClose,
  products,
  personas,
  currentUser,
  existingArtwork,
  settings,
  onCommitUpload,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedProductCode, setSelectedProductCode] = useState<string>(
    existingArtwork?.productCode ?? 'AUTO'
  );
  const [uploaderId, setUploaderId] = useState<string>(currentUser.id);
  const [uploadNote, setUploadNote] = useState('');
  const [fileName, setFileName] = useState('');
  const [imageUrl, setImageUrl] = useState<string>('');
  const [scanning, setScanning] = useState(false);
  const [scanStage, setScanStage] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    product: ProductMaster | null;
    matchConfidence: number;
    findings: RuleFinding[];
    ocrSummary: OcrSummary;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const isRevision = Boolean(existingArtwork);

  const resetAndClose = () => {
    setFileName('');
    setImageUrl('');
    setResult(null);
    setScanError(null);
    setUploadNote('');
    setScanning(false);
    setScanProgress(0);
    onClose();
  };

  const handleFileSelected = async (file: File) => {
    setScanError(null);
    setResult(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result);
      setImageUrl(dataUrl);
      await runScan(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const runScan = async (url: string, forcedCode?: string) => {
    setScanning(true);
    setScanError(null);
    const codeToUse = forcedCode ?? (isRevision ? existingArtwork!.productCode : selectedProductCode);
    try {
      const check = await analyzeArtworkImage(
        url,
        products,
        codeToUse === 'AUTO' ? undefined : codeToUse,
        (stage, prog) => {
          setScanStage(stage);
          setScanProgress(prog);
        },
        settings
      );
      setResult({
        product: check.matchedProduct,
        matchConfidence: check.matchConfidence,
        findings: check.findings,
        ocrSummary: check.ocrSummary,
      });
      if (!check.matchedProduct) {
        setScanError(
          'Could not auto-detect which product master this artwork belongs to. Please select a product from the dropdown and re-run check.'
        );
      }
    } catch (err) {
      setScanError(
        `OCR scan error: ${err instanceof Error ? err.message : 'Unable to process image'}`
      );
    } finally {
      setScanning(false);
    }
  };

  const handleCommit = async () => {
    if (!result?.product || !imageUrl) return;
    setSaving(true);
    const uploader = personas.find((p) => p.id === uploaderId) ?? currentUser;
    const displayCode = isRevision
      ? existingArtwork!.displayCode
      : `U${String(Math.floor(Math.random() * 899 + 100))}`;

    await onCommitUpload({
      mode: isRevision ? 'NEW_VERSION' : 'NEW_ARTWORK',
      targetArtworkId: existingArtwork?.artworkId,
      displayCode,
      product: result.product,
      fileName: fileName || 'uploaded-artwork.png',
      imageUrl,
      uploader,
      uploadNote,
      findings: result.findings,
      ocrSummary: result.ocrSummary,
    });
    setSaving(false);
    resetAndClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-medium text-ink-900">
              {isRevision
                ? `Upload new version for ${existingArtwork!.displayCode}`
                : 'Upload & check unseen artwork'}
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">
              Runs live in-browser Tesseract.js OCR + bounding-box font check + deterministic rules 1.1–3.3.
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg p-1.5 text-ink-400 transition hover:bg-ink-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Meta row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">
                Product Master Reference
              </label>
              <select
                value={isRevision ? existingArtwork!.productCode : selectedProductCode}
                disabled={isRevision || scanning}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedProductCode(next);
                  if (imageUrl) void runScan(imageUrl, next);
                }}
                className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-600 focus:outline-none disabled:bg-ink-50"
              >
                {!isRevision && <option value="AUTO">Auto-detect product from artwork text</option>}
                {products.map((p) => (
                  <option key={p.productCode} value={p.productCode}>
                    {p.productCode} — {p.productName} ({p.netQuantity}, ₹{p.mrpInr})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-700">
                Uploaded By (Rule 4.4 blocks self-approval)
              </label>
              <select
                value={uploaderId}
                onChange={(e) => setUploaderId(e.target.value)}
                className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 focus:border-brand-600 focus:outline-none"
              >
                {personas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.roleLabel}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Drop zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFileSelected(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className="cursor-pointer rounded-xl border-2 border-dashed border-ink-200 bg-ink-50/70 p-6 text-center transition hover:border-brand-500/60 hover:bg-brand-50/30"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileSelected(f);
              }}
            />
            {imageUrl ? (
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:text-left">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="h-28 w-auto rounded-lg border border-ink-200 bg-white object-contain"
                />
                <div className="flex-1">
                  <p className="font-mono text-xs font-medium text-ink-900">{fileName}</p>
                  <p className="mt-1 text-xs text-ink-500">Click or drop another PNG/JPG to replace</p>
                  {scanning && (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-brand-700">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        {scanStage || 'Scanning artwork…'} ({Math.round(scanProgress * 100)}%)
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-ink-200">
                        <div
                          className="h-full rounded-full bg-brand-600 transition-all duration-150"
                          style={{ width: `${Math.max(4, Math.round(scanProgress * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <UploadCloud className="h-9 w-9 text-ink-400" />
                <p className="text-sm font-medium text-ink-900">
                  Drop an artwork PNG/JPG here, or click to browse
                </p>
                <p className="text-xs text-ink-500">
                  Supports side-by-side Front &amp; Back panel flats (like A01–A12) or single-panel labels
                </p>
              </div>
            )}
          </div>

          {/* Revision note */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-700">
              {isRevision ? 'What changed in this revision?' : 'Upload note (optional)'}
            </label>
            <input
              type="text"
              value={uploadNote}
              onChange={(e) => setUploadNote(e.target.value)}
              placeholder={
                isRevision
                  ? 'e.g., Fixed MRP to match master, enlarged font size…'
                  : 'e.g., Initial Q4 launch artwork from agency'
              }
              className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:outline-none"
            />
          </div>

          {scanError && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{scanError}</span>
            </div>
          )}

          {/* Check result preview */}
          {result && (
            <div className="space-y-3 rounded-xl border border-ink-200 bg-ink-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {result.findings.length === 0 ? (
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-5 w-5 text-rose-600" />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-ink-900">
                      {result.findings.length === 0
                        ? 'Clean automated check — 0 issues found'
                        : `${result.findings.length} compliance issue${result.findings.length === 1 ? '' : 's'} detected`}
                    </p>
                    <p className="font-mono text-[11px] text-ink-500">
                      Matched: {result.product ? `${result.product.productCode} (${result.product.productName})` : 'None'} ·{' '}
                      OCR {(result.ocrSummary.durationMs / 1000).toFixed(1)}s · {result.ocrSummary.meanConfidence}% confidence
                      {settings.aiProvider === 'GEMINI' && settings.aiApiKey ? ' · +AI claim check' : ''}
                    </p>
                  </div>
                </div>
                {settings.aiProvider === 'GEMINI' && settings.aiApiKey && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    <Sparkles className="h-3 w-3" /> Hybrid AI
                  </span>
                )}
              </div>

              {result.findings.length > 0 && (
                <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                  {result.findings.map((f) => (
                    <li
                      key={f.id}
                      className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={f.severity} />
                        <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-700">
                          Rule {f.ruleId}
                        </span>
                        <span className="font-mono text-[10px] text-ink-500">{f.errorType}</span>
                      </div>
                      <p className="mt-1 text-ink-800">{f.detail}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[11px] text-ink-500">
                Note: Passing automated checks never marks an artwork “Ready to Print”. It enters Step 1 (Design Lead) for human approval.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-ink-200 bg-ink-50/70 px-6 py-3.5">
          <button
            type="button"
            onClick={resetAndClose}
            className="rounded-lg border border-ink-200 bg-white px-4 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!result?.product || scanning || saving}
            onClick={handleCommit}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {isRevision
              ? 'Save new version & restart at Step 1'
              : 'Add artwork & start Step 1 review'}
          </button>
        </div>
      </div>
    </div>
  );
};
