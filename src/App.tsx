import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Upload,
  FileSpreadsheet,
  Settings,
  Search,
  CheckCircle2,
  AlertTriangle,
  Download,
  History,
  ListChecks,
  Clock,
  GitBranch,
  ScanSearch,
  Info,
} from 'lucide-react';
import type {
  ArtworkRecord,
  AuditEvent,
  CheckerSettings,
  IntegrityCheckResult,
  OcrSummary,
  ProductMaster,
  RuleFinding,
  UserPersona,
} from './types';
import {
  PRODUCT_MASTER,
  RULES_CATALOG,
  USER_PERSONAS,
  createSeedState,
} from './data/seedData';
import { verifyAuditChain, appendAuditEvent } from './engine/auditChain';
import {
  approveActiveStep,
  createInitialApprovalSteps,
  rejectActiveStep,
} from './engine/workflow';
import { analyzeArtworkImage } from './engine/ocrChecker';
import { getLocationLabel } from './engine/ruleEngine';
import {
  buildSingleVersionCsv,
  downloadTextFile,
  exportAuditJson,
} from './utils/exportCsv';
import { StatusBadge, SeverityBadge } from './components/StatusBadge';
import { ArtworkViewer } from './components/ArtworkViewer';
import { ApprovalTimeline } from './components/ApprovalTimeline';
import { UploadModal } from './components/UploadModal';
import { AuditIntegrityPanel } from './components/AuditIntegrityPanel';
import { BatchReportModal } from './components/BatchReportModal';
import { SettingsModal } from './components/SettingsModal';

const STORAGE_KEY = 'packproof_state_v1';
const SETTINGS_KEY = 'packproof_settings_v1';

interface StoredState {
  artworks: ArtworkRecord[];
  auditLog: AuditEvent[];
}

export function App() {
  const [artworks, setArtworks] = useState<ArtworkRecord[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEvent[]>([]);
  const [cleanBackupLog, setCleanBackupLog] = useState<AuditEvent[] | null>(null);
  const [integrity, setIntegrity] = useState<IntegrityCheckResult | null>(null);
  const [loading, setLoading] = useState(true);

  const [currentUserId, setCurrentUserId] = useState<string>(USER_PERSONAS[1].id); // Start as Design Lead so Step 1 is immediately interactive!
  const [selectedArtworkId, setSelectedArtworkId] = useState<string>('A02');
  const [selectedVersionId, setSelectedVersionId] = useState<string>('A02-v2');
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'FINDINGS' | 'APPROVALS' | 'AUDIT'>('FINDINGS');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'FLAGGED' | 'IN_REVIEW' | 'READY' | 'REJECTED'>('ALL');

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadTargetArtwork, setUploadTargetArtwork] = useState<ArtworkRecord | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [scanningId, setScanningId] = useState<string | null>(null);
  const [scanStage, setScanStage] = useState('');
  const [scanProgress, setScanProgress] = useState(0);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err' | 'info'; message: string } | null>(null);

  const [settings, setSettings] = useState<CheckerSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore
    }
    return { aiProvider: 'NONE', aiApiKey: '', aiModel: 'gemini-2.0-flash' };
  });

  const showToast = useCallback((kind: 'ok' | 'err' | 'info', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  }, []);

  const persistState = useCallback((nextArtworks: ArtworkRecord[], nextLog: AuditEvent[]) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ artworks: nextArtworks, auditLog: nextLog } satisfies StoredState)
      );
    } catch {
      // localStorage quota exceeded (e.g., very large uploaded PNGs) — keep running in memory
    }
  }, []);

  const runIntegrityCheck = useCallback(async (logToVerify: AuditEvent[]) => {
    const res = await verifyAuditChain(logToVerify);
    setIntegrity(res);
    return res;
  }, []);

  // Load initial state from localStorage or seed
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredState;
          if (parsed?.artworks?.length && parsed?.auditLog?.length) {
            if (!cancelled) {
              setArtworks(parsed.artworks);
              setAuditLog(parsed.auditLog);
              const first = parsed.artworks.find((a) => a.artworkId === 'A02') ?? parsed.artworks[0];
              setSelectedArtworkId(first.artworkId);
              setSelectedVersionId(first.versions[first.versions.length - 1].versionId);
              await runIntegrityCheck(parsed.auditLog);
              setLoading(false);
            }
            return;
          }
        }
      } catch {
        // fall through to seed
      }
      const seeded = await createSeedState();
      if (!cancelled) {
        setArtworks(seeded.artworks);
        setAuditLog(seeded.auditLog);
        persistState(seeded.artworks, seeded.auditLog);
        await runIntegrityCheck(seeded.auditLog);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [persistState, runIntegrityCheck]);

  const currentUser = useMemo<UserPersona>(
    () => USER_PERSONAS.find((p) => p.id === currentUserId) ?? USER_PERSONAS[0],
    [currentUserId]
  );

  const selectedArtwork = useMemo(
    () => artworks.find((a) => a.artworkId === selectedArtworkId) ?? artworks[0] ?? null,
    [artworks, selectedArtworkId]
  );

  const selectedVersion = useMemo(() => {
    if (!selectedArtwork) return null;
    return (
      selectedArtwork.versions.find((v) => v.versionId === selectedVersionId) ??
      selectedArtwork.versions[selectedArtwork.versions.length - 1] ??
      null
    );
  }, [selectedArtwork, selectedVersionId]);

  const previousVersion = useMemo(() => {
    if (!selectedArtwork || !selectedVersion) return undefined;
    const idx = selectedArtwork.versions.findIndex((v) => v.versionId === selectedVersion.versionId);
    return idx > 0 ? selectedArtwork.versions[idx - 1] : undefined;
  }, [selectedArtwork, selectedVersion]);

  const selectedProduct = useMemo<ProductMaster | undefined>(
    () => PRODUCT_MASTER.find((p) => p.productCode === selectedArtwork?.productCode),
    [selectedArtwork]
  );

  const stats = useMemo(() => {
    let ready = 0;
    let flagged = 0;
    let waitingOnMe = 0;
    for (const art of artworks) {
      const latest = art.versions[art.versions.length - 1];
      if (!latest) continue;
      if (latest.status === 'READY_TO_PRINT') ready += 1;
      if (latest.findings.length > 0) flagged += 1;
      if (
        latest.status === 'IN_REVIEW' &&
        latest.currentWaitingRole === currentUser.role &&
        latest.uploadedBy !== currentUser.id
      ) {
        waitingOnMe += 1;
      }
    }
    return { total: artworks.length, ready, flagged, waitingOnMe };
  }, [artworks, currentUser]);

  const filteredArtworks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return artworks.filter((art) => {
      const latest = art.versions[art.versions.length - 1];
      if (!latest) return false;
      if (q) {
        const hay = `${art.displayCode} ${art.productCode} ${art.productName} ${latest.fileName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'FLAGGED') return latest.findings.length > 0;
      if (statusFilter === 'IN_REVIEW') return latest.status === 'IN_REVIEW';
      if (statusFilter === 'READY') return latest.status === 'READY_TO_PRINT';
      if (statusFilter === 'REJECTED') return latest.status === 'REJECTED_TO_DESIGN';
      return true;
    });
  }, [artworks, searchQuery, statusFilter]);

  const selectArtwork = (art: ArtworkRecord) => {
    setSelectedArtworkId(art.artworkId);
    setSelectedVersionId(art.versions[art.versions.length - 1].versionId);
    setSelectedFindingId(null);
  };

  const handleSaveSettings = (next: CheckerSettings) => {
    setSettings(next);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    showToast('ok', 'Checker settings saved.');
  };

  const handleResetDemo = async () => {
    localStorage.removeItem(STORAGE_KEY);
    setCleanBackupLog(null);
    const seeded = await createSeedState();
    setArtworks(seeded.artworks);
    setAuditLog(seeded.auditLog);
    persistState(seeded.artworks, seeded.auditLog);
    setSelectedArtworkId('A02');
    setSelectedVersionId('A02-v2');
    await runIntegrityCheck(seeded.auditLog);
    showToast('info', 'Demo workspace restored to original A01–A12 + A02_v2 baseline.');
  };

  const handleApprove = async (comment: string): Promise<string | undefined> => {
    if (!selectedArtwork || !selectedVersion) return 'No version selected.';
    if (cleanBackupLog) {
      return 'Restore the tampered demo audit log before recording new approvals.';
    }
    const res = await approveActiveStep(
      selectedArtwork,
      selectedVersion.versionId,
      currentUser,
      comment,
      auditLog
    );
    if (res.error) return res.error;
    const nextArtworks = artworks.map((a) =>
      a.artworkId === res.artwork.artworkId ? res.artwork : a
    );
    setArtworks(nextArtworks);
    setAuditLog(res.auditLog);
    persistState(nextArtworks, res.auditLog);
    await runIntegrityCheck(res.auditLog);
    const updatedV = res.artwork.versions.find((v) => v.versionId === selectedVersion.versionId);
    if (updatedV?.status === 'READY_TO_PRINT') {
      showToast('ok', `${selectedArtwork.displayCode} ${updatedV.label} marked READY TO PRINT!`);
    } else {
      showToast('ok', `Approved by ${currentUser.roleLabel}. Sealed in SHA-256 ledger.`);
    }
    return undefined;
  };

  const handleReject = async (comment: string): Promise<string | undefined> => {
    if (!selectedArtwork || !selectedVersion) return 'No version selected.';
    if (cleanBackupLog) {
      return 'Restore the tampered demo audit log before recording rejections.';
    }
    const res = await rejectActiveStep(
      selectedArtwork,
      selectedVersion.versionId,
      currentUser,
      comment,
      auditLog
    );
    if (res.error) return res.error;
    const nextArtworks = artworks.map((a) =>
      a.artworkId === res.artwork.artworkId ? res.artwork : a
    );
    setArtworks(nextArtworks);
    setAuditLog(res.auditLog);
    persistState(nextArtworks, res.auditLog);
    await runIntegrityCheck(res.auditLog);
    showToast('info', `${selectedArtwork.displayCode} ${selectedVersion.label} rejected and returned to Design.`);
    return undefined;
  };

  const handleCommitUpload = async (payload: {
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
  }) => {
    const nowIso = new Date().toISOString();
    let updatedArtworks: ArtworkRecord[] = artworks;
    let newArtworkId = payload.displayCode;
    let newVersionId = '';
    let newVersionLabel = 'v1';

    if (payload.mode === 'NEW_VERSION' && payload.targetArtworkId) {
      const target = artworks.find((a) => a.artworkId === payload.targetArtworkId);
      if (!target) return;
      newArtworkId = target.artworkId;
      const nextNum = target.versions.length + 1;
      newVersionLabel = `v${nextNum}`;
      newVersionId = `${target.artworkId}-${newVersionLabel}`;

      const newVersion = {
        versionId: newVersionId,
        versionNumber: nextNum,
        label: newVersionLabel,
        fileName: payload.fileName,
        imageUrl: payload.imageUrl,
        uploadedBy: payload.uploader.id,
        uploadedByName: payload.uploader.name,
        uploadedAt: nowIso,
        uploadNote: payload.uploadNote || undefined,
        status: 'IN_REVIEW' as const,
        findings: payload.findings,
        ocrSummary: payload.ocrSummary,
        approvalSteps: createInitialApprovalSteps(),
        currentWaitingRole: 'DESIGN_LEAD' as const,
      };

      updatedArtworks = artworks.map((a) =>
        a.artworkId === target.artworkId
          ? { ...a, versions: [...a.versions, newVersion] }
          : a
      );
    } else {
      newVersionId = `${payload.displayCode}-v1`;
      const newArt: ArtworkRecord = {
        artworkId: payload.displayCode,
        displayCode: payload.displayCode,
        productCode: payload.product.productCode,
        productName: payload.product.productName,
        versions: [
          {
            versionId: newVersionId,
            versionNumber: 1,
            label: 'v1',
            fileName: payload.fileName,
            imageUrl: payload.imageUrl,
            uploadedBy: payload.uploader.id,
            uploadedByName: payload.uploader.name,
            uploadedAt: nowIso,
            uploadNote: payload.uploadNote || undefined,
            status: 'IN_REVIEW',
            findings: payload.findings,
            ocrSummary: payload.ocrSummary,
            approvalSteps: createInitialApprovalSteps(),
            currentWaitingRole: 'DESIGN_LEAD',
          },
        ],
      };
      updatedArtworks = [newArt, ...artworks];
    }

    let nextLog = cleanBackupLog ?? auditLog;
    if (cleanBackupLog) setCleanBackupLog(null);

    nextLog = await appendAuditEvent(nextLog, {
      artworkId: newArtworkId,
      versionId: newVersionId,
      versionLabel: newVersionLabel,
      action: 'UPLOADED',
      actorId: payload.uploader.id,
      actorName: payload.uploader.name,
      actorRole: payload.uploader.role,
      comment: payload.uploadNote || undefined,
      summary: `${newArtworkId} ${newVersionLabel} (${payload.fileName}) uploaded by ${payload.uploader.name}${
        payload.mode === 'NEW_VERSION' ? ' — approvals restarted at Step 1 (Rule 4.3)' : ''
      }`,
      timestamp: nowIso,
    });

    nextLog = await appendAuditEvent(nextLog, {
      artworkId: newArtworkId,
      versionId: newVersionId,
      versionLabel: newVersionLabel,
      action: 'CHECK_COMPLETED',
      actorId: 'system',
      actorName: 'PackProof OCR Checker',
      actorRole: 'SYSTEM',
      summary: `Live Tesseract.js OCR + rules complete: ${
        payload.findings.length === 0
          ? '0 issues found'
          : `${payload.findings.length} issue${payload.findings.length === 1 ? '' : 's'} flagged`
      }`,
      timestamp: new Date(new Date(nowIso).getTime() + 1).toISOString(),
    });

    setArtworks(updatedArtworks);
    setAuditLog(nextLog);
    setSelectedArtworkId(newArtworkId);
    setSelectedVersionId(newVersionId);
    setSelectedFindingId(null);
    setActiveTab(payload.findings.length > 0 ? 'FINDINGS' : 'APPROVALS');
    persistState(updatedArtworks, nextLog);
    await runIntegrityCheck(nextLog);
    showToast(
      'ok',
      `${newArtworkId} ${newVersionLabel} uploaded & scanned (${payload.findings.length} finding${
        payload.findings.length === 1 ? '' : 's'
      }).`
    );
  };

  const handleRescanLiveOcr = async () => {
    if (!selectedArtwork || !selectedVersion) return;
    setScanningId(selectedVersion.versionId);
    setScanStage('Initializing Tesseract.js…');
    setScanProgress(0.05);
    try {
      const check = await analyzeArtworkImage(
        selectedVersion.imageUrl,
        PRODUCT_MASTER,
        selectedArtwork.productCode,
        (stage, prog) => {
          setScanStage(stage);
          setScanProgress(prog);
        },
        settings
      );

      const updatedArtworks = artworks.map((a) =>
        a.artworkId !== selectedArtwork.artworkId
          ? a
          : {
              ...a,
              versions: a.versions.map((v) =>
                v.versionId !== selectedVersion.versionId
                  ? v
                  : {
                      ...v,
                      findings: check.findings,
                      ocrSummary: check.ocrSummary,
                    }
              ),
            }
      );

      setArtworks(updatedArtworks);
      persistState(updatedArtworks, auditLog);
      showToast(
        'ok',
        `Live OCR scan finished in ${(check.ocrSummary.durationMs / 1000).toFixed(1)}s — ${
          check.findings.length
        } finding${check.findings.length === 1 ? '' : 's'} detected.`
      );
    } catch (err) {
      showToast(
        'err',
        `OCR scan failed: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setScanningId(null);
      setScanStage('');
      setScanProgress(0);
    }
  };

  const handleSimulateTamper = async () => {
    if (auditLog.length < 2) return;
    const targetIdx = auditLog.findIndex((e) => e.action === 'APPROVED');
    const idx = targetIdx >= 0 ? targetIdx : 1;
    setCleanBackupLog(auditLog);
    const tampered = auditLog.map((ev, i) =>
      i === idx
        ? {
            ...ev,
            comment: 'SILENTLY EDITED AFTER APPROVAL — "Everything looked fine!"',
          }
        : ev
    );
    setAuditLog(tampered);
    const res = await runIntegrityCheck(tampered);
    setActiveTab('AUDIT');
    if (!res.valid) {
      showToast('err', `Tamper test succeeded! Verifier caught modification at event #${idx + 1}.`);
    }
  };

  const handleRestoreTamper = async () => {
    if (!cleanBackupLog) return;
    setAuditLog(cleanBackupLog);
    setCleanBackupLog(null);
    await runIntegrityCheck(cleanBackupLog);
    showToast('ok', 'Clean SHA-256 audit log restored and verified.');
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-50">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <p className="font-serif text-lg font-medium text-ink-900">Loading PackProof…</p>
          <p className="text-xs text-ink-500">Verifying SHA-256 audit ledger &amp; loading artworks</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-ink-50 text-ink-900">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-ink-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-700 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-serif text-lg font-semibold leading-tight text-ink-900">
                PackProof
              </h1>
              <p className="text-[11px] text-ink-500">
                Artwork compliance checker &amp; tamper-evident tracker
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Active role switcher */}
            <div className="flex items-center gap-2 rounded-lg border border-ink-200 bg-ink-50 px-2.5 py-1.5">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ${currentUser.color}`}
              >
                {currentUser.initials}
              </span>
              <div className="flex flex-col">
                <span className="text-[9px] font-semibold uppercase tracking-wide text-ink-400">
                  Acting as
                </span>
                <select
                  aria-label="Switch reviewer persona"
                  value={currentUserId}
                  onChange={(e) => setCurrentUserId(e.target.value)}
                  className="bg-transparent pr-1 text-xs font-semibold text-ink-900 focus:outline-none"
                >
                  {USER_PERSONAS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {p.roleLabel}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setBatchOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-800 transition hover:bg-ink-50"
            >
              <FileSpreadsheet className="h-4 w-4 text-brand-700" />
              <span className="hidden sm:inline">check_results.csv</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-2 text-xs font-medium text-ink-800 transition hover:bg-ink-50"
              title="Rules, Product Master & AI Settings"
            >
              <Settings className="h-4 w-4 text-ink-600" />
              <span className="hidden md:inline">Rules &amp; Master</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setUploadTargetArtwork(null);
                setUploadOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-700 px-3.5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-brand-600"
            >
              <Upload className="h-4 w-4" />
              Upload artwork
            </button>
          </div>
        </div>

        {/* Integrity + KPI strip */}
        <div className="border-t border-ink-100 bg-ink-50/70">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-6">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-ink-600">
                <strong className="text-ink-900">{stats.total}</strong> artworks
              </span>
              <span className="text-ink-300">·</span>
              <span className="text-emerald-700">
                <strong>{stats.ready}</strong> ready to print
              </span>
              <span className="text-ink-300">·</span>
              <span className="text-rose-700">
                <strong>{stats.flagged}</strong> with rule flags
              </span>
              <span className="text-ink-300">·</span>
              <span className="text-amber-800">
                <strong>{stats.waitingOnMe}</strong> waiting on {currentUser.roleLabel}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab('AUDIT')}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition ${
                integrity && !integrity.valid
                  ? 'bg-rose-600 text-white'
                  : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
              }`}
            >
              {integrity && !integrity.valid ? (
                <>
                  <ShieldAlert className="h-3 w-3" /> TAMPER DETECTED
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3 w-3" /> Ledger intact ({auditLog.length} events)
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main layout */}
      <main className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-5 px-4 py-5 sm:px-6 lg:grid-cols-12">
        {/* Sidebar Queue */}
        <aside className="flex flex-col gap-3 lg:col-span-3">
          <div className="rounded-xl border border-ink-200 bg-white p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search artwork or SKU…"
                className="w-full rounded-lg border border-ink-200 bg-ink-50/70 py-1.5 pl-8 pr-3 text-xs text-ink-900 placeholder:text-ink-400 focus:border-brand-600 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1">
              {(
                [
                  ['ALL', 'All'],
                  ['FLAGGED', 'Flagged'],
                  ['IN_REVIEW', 'In review'],
                  ['READY', 'Ready'],
                  ['REJECTED', 'Rejected'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                    statusFilter === key
                      ? 'bg-brand-700 text-white'
                      : 'bg-ink-50 text-ink-600 hover:bg-ink-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex max-h-[calc(100vh-250px)] flex-col gap-1.5 overflow-y-auto pr-0.5">
            {filteredArtworks.map((art) => {
              const latest = art.versions[art.versions.length - 1];
              const isSelected = selectedArtwork?.artworkId === art.artworkId;
              const waiting =
                latest.status === 'IN_REVIEW' && latest.currentWaitingRole
                  ? USER_PERSONAS.find((p) => p.role === latest.currentWaitingRole)?.roleLabel
                  : null;
              return (
                <button
                  key={art.artworkId}
                  type="button"
                  onClick={() => selectArtwork(art)}
                  className={`flex w-full flex-col gap-1.5 rounded-xl border p-3 text-left transition ${
                    isSelected
                      ? 'border-brand-600 bg-white shadow-sm ring-1 ring-brand-600/20'
                      : 'border-ink-200/80 bg-white/80 hover:border-ink-300 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-xs font-bold text-ink-900">
                        {art.displayCode}
                      </span>
                      <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[10px] text-ink-600">
                        {latest.label}
                      </span>
                      {art.versions.length > 1 && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-brand-700">
                          <GitBranch className="h-2.5 w-2.5" />
                          {art.versions.length}
                        </span>
                      )}
                    </div>
                    {latest.findings.length > 0 ? (
                      <span className="inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        {latest.findings.length}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        OK
                      </span>
                    )}
                  </div>

                  <p className="truncate text-xs font-medium text-ink-800">{art.productName}</p>

                  <div className="flex items-center justify-between gap-2">
                    <StatusBadge status={latest.status} compact />
                    {waiting && (
                      <span className="truncate font-mono text-[10px] text-ink-400">
                        → {waiting}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
            {filteredArtworks.length === 0 && (
              <div className="rounded-xl border border-dashed border-ink-200 bg-white p-6 text-center text-xs text-ink-500">
                No artworks match your filter.
              </div>
            )}
          </div>
        </aside>

        {/* Main Workspace */}
        <section className="flex flex-col gap-4 lg:col-span-9">
          {selectedArtwork && selectedVersion ? (
            <>
              {/* Artwork Header Card */}
              <div className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-ink-900 px-2 py-0.5 font-mono text-xs font-semibold text-white">
                        {selectedArtwork.displayCode}
                      </span>
                      <span className="rounded bg-ink-100 px-2 py-0.5 font-mono text-xs text-ink-700">
                        {selectedArtwork.productCode}
                      </span>
                      <StatusBadge status={selectedVersion.status} />
                    </div>
                    <h2 className="mt-2 font-serif text-2xl font-medium text-ink-900">
                      {selectedArtwork.productName}
                    </h2>
                    {selectedProduct && (
                      <p className="mt-0.5 text-xs text-ink-500">
                        Master: {selectedProduct.netQuantity} · MRP ₹{selectedProduct.mrpInr} ·{' '}
                        {selectedProduct.ingredientsInOrder.length} ingredients · Uploaded by{' '}
                        <strong className="text-ink-700">{selectedVersion.uploadedByName}</strong>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const csv = buildSingleVersionCsv(
                          selectedArtwork.versions.length > 1 && selectedVersion.versionNumber > 1
                            ? `${selectedArtwork.displayCode}_${selectedVersion.label}`
                            : selectedArtwork.displayCode,
                          selectedVersion
                        );
                        downloadTextFile(
                          `${selectedArtwork.displayCode}_${selectedVersion.label}_report.csv`,
                          csv
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-ink-200 bg-white px-3 py-1.5 text-xs font-medium text-ink-700 hover:bg-ink-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Export CSV
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setUploadTargetArtwork(selectedArtwork);
                        setUploadOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-brand-600/30 bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload v{selectedArtwork.versions.length + 1}
                    </button>
                  </div>
                </div>

                {/* Version switcher pills */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">
                    Versions
                  </span>
                  {selectedArtwork.versions.map((v) => {
                    const active = v.versionId === selectedVersion.versionId;
                    return (
                      <button
                        key={v.versionId}
                        type="button"
                        onClick={() => {
                          setSelectedVersionId(v.versionId);
                          setSelectedFindingId(null);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active
                            ? 'border-ink-900 bg-ink-900 text-white'
                            : 'border-ink-200 bg-white text-ink-700 hover:bg-ink-50'
                        }`}
                      >
                        <span className="font-mono">{v.label}</span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            v.status === 'READY_TO_PRINT'
                              ? 'bg-emerald-400'
                              : v.status === 'REJECTED_TO_DESIGN'
                              ? 'bg-rose-400'
                              : v.status === 'SUPERSEDED'
                              ? 'bg-ink-400'
                              : 'bg-amber-400'
                          }`}
                        />
                        <span className={active ? 'text-white/75' : 'text-ink-400'}>
                          {v.findings.length === 0 ? 'clean' : `${v.findings.length} flagged`}
                        </span>
                      </button>
                    );
                  })}
                  {selectedVersion.uploadNote && (
                    <span className="ml-auto inline-flex items-center gap-1 text-[11px] italic text-ink-500">
                      <Info className="h-3 w-3" /> “{selectedVersion.uploadNote}”
                    </span>
                  )}
                </div>
              </div>

              {/* Artwork Viewer */}
              <ArtworkViewer
                version={selectedVersion}
                compareVersion={previousVersion}
                selectedFindingId={selectedFindingId}
                onSelectFinding={setSelectedFindingId}
                onRescanOcr={handleRescanLiveOcr}
                scanning={scanningId === selectedVersion.versionId}
                scanStage={scanStage}
                scanProgress={scanProgress}
              />

              {/* Lower tabbed panel */}
              <div className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
                <div className="flex flex-wrap items-center gap-1 border-b border-ink-200 bg-ink-50/70 px-4 py-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('FINDINGS')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      activeTab === 'FINDINGS'
                        ? 'bg-white text-ink-900 shadow-sm'
                        : 'text-ink-500 hover:text-ink-900'
                    }`}
                  >
                    <ListChecks className="h-4 w-4" />
                    Compliance Findings
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                        selectedVersion.findings.length === 0
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {selectedVersion.findings.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('APPROVALS')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      activeTab === 'APPROVALS'
                        ? 'bg-white text-ink-900 shadow-sm'
                        : 'text-ink-500 hover:text-ink-900'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    Approvals &amp; Timings
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('AUDIT')}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
                      activeTab === 'AUDIT'
                        ? 'bg-white text-ink-900 shadow-sm'
                        : 'text-ink-500 hover:text-ink-900'
                    }`}
                  >
                    <History className="h-4 w-4" />
                    Tamper-Evident Log
                  </button>
                </div>

                <div className="p-4 sm:p-5">
                  {activeTab === 'FINDINGS' && (
                    <div className="space-y-3">
                      {selectedVersion.findings.length === 0 ? (
                        <div className="flex flex-col items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-6 py-8 text-center">
                          <CheckCircle2 className="h-8 w-8 text-emerald-600" />
                          <h3 className="text-sm font-semibold text-emerald-900">
                            No automated compliance defects found
                          </h3>
                          <p className="max-w-md text-xs text-emerald-800">
                            All checks against Rules 1.1–3.3 passed. Remember: automated checks assist reviewers — this version still requires all 5 human approvals before it is Ready to Print.
                          </p>
                          <button
                            type="button"
                            onClick={() => setActiveTab('APPROVALS')}
                            className="mt-2 rounded-lg bg-brand-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-600"
                          >
                            Review approval workflow →
                          </button>
                        </div>
                      ) : (
                        selectedVersion.findings.map((f, idx) => {
                          const isSelected = selectedFindingId === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => setSelectedFindingId(isSelected ? null : f.id)}
                              className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                                isSelected
                                  ? 'border-rose-400 bg-rose-50/60 ring-1 ring-rose-300'
                                  : 'border-ink-200 bg-white hover:border-ink-300'
                              }`}
                            >
                              <span
                                className={`mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full font-mono text-xs font-bold text-white ${
                                  f.severity === 'CRITICAL' ? 'bg-rose-600' : 'bg-amber-600'
                                }`}
                              >
                                {idx + 1}
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <SeverityBadge severity={f.severity} />
                                  <span className="rounded bg-brand-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand-700">
                                    Rule {f.ruleId}
                                  </span>
                                  <span className="font-mono text-[10px] font-semibold text-ink-600">
                                    {f.errorType}
                                  </span>
                                  <span className="ml-auto rounded bg-ink-100 px-1.5 py-0.5 text-[10px] text-ink-500">
                                    {getLocationLabel(f.panel)}
                                  </span>
                                </div>
                                <p className="mt-1.5 text-sm font-medium text-ink-900">
                                  {f.detail}
                                </p>
                                <p className="mt-0.5 text-[11px] text-ink-500">
                                  Rule reference: {f.ruleTitle} · Source: {f.source.replace(/_/g, ' ').toLowerCase()}
                                </p>
                                {(f.expected || f.found) && (
                                  <div className="mt-2 grid grid-cols-1 gap-2 rounded-lg bg-ink-50 p-2 text-[11px] sm:grid-cols-2">
                                    <div>
                                      <span className="font-mono text-[10px] uppercase text-ink-400">
                                        Expected
                                      </span>
                                      <p className="font-medium text-emerald-800">
                                        {f.expected || '—'}
                                      </p>
                                    </div>
                                    <div>
                                      <span className="font-mono text-[10px] uppercase text-ink-400">
                                        Found on pack
                                      </span>
                                      <p className="font-medium text-rose-800">
                                        {f.found || '—'}
                                      </p>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })
                      )}

                      {/* OCR measurement readout */}
                      {selectedVersion.ocrSummary && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ink-100 bg-ink-50/70 px-3.5 py-2 font-mono text-[11px] text-ink-600">
                          <span className="inline-flex items-center gap-1.5">
                            <ScanSearch className="h-3.5 w-3.5 text-ink-400" />
                            Rule 2.1 text height proxy: Ingredient ~
                            {selectedVersion.ocrSummary.ingredientMedianHeightPx?.toFixed(0) ?? '—'}px ·
                            MRP ~{selectedVersion.ocrSummary.mrpHeightPx?.toFixed(0) ?? '—'}px ·
                            Net Qty ~{selectedVersion.ocrSummary.netQtyHeightPx?.toFixed(0) ?? '—'}px
                          </span>
                          <span>
                            {selectedVersion.ocrSummary.engine} · {selectedVersion.ocrSummary.meanConfidence}% conf
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'APPROVALS' && (
                    <ApprovalTimeline
                      version={selectedVersion}
                      currentUser={currentUser}
                      onApprove={handleApprove}
                      onReject={handleReject}
                      onRequestNewVersion={() => {
                        setUploadTargetArtwork(selectedArtwork);
                        setUploadOpen(true);
                      }}
                      onSwitchToRole={(role) => {
                        const next = USER_PERSONAS.find((p) => p.role === role);
                        if (next) setCurrentUserId(next.id);
                      }}
                    />
                  )}

                  {activeTab === 'AUDIT' && (
                    <AuditIntegrityPanel
                      auditLog={auditLog}
                      integrity={integrity}
                      onVerify={() => void runIntegrityCheck(auditLog)}
                      onSimulateTamper={() => void handleSimulateTamper()}
                      onRestoreTamper={() => void handleRestoreTamper()}
                      isTamperedDemo={Boolean(cleanBackupLog)}
                      onExportJson={() => exportAuditJson(artworks, auditLog)}
                      filterArtworkId={selectedArtwork.artworkId}
                    />
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-12 text-center text-sm text-ink-500">
              Select an artwork from the queue or upload a new one.
            </div>
          )}
        </section>
      </main>

      {/* Modals */}
      <UploadModal
        open={uploadOpen}
        onClose={() => {
          setUploadOpen(false);
          setUploadTargetArtwork(null);
        }}
        products={PRODUCT_MASTER}
        personas={USER_PERSONAS}
        currentUser={currentUser}
        existingArtwork={uploadTargetArtwork}
        settings={settings}
        onCommitUpload={handleCommitUpload}
      />

      <BatchReportModal
        open={batchOpen}
        onClose={() => setBatchOpen(false)}
        artworks={artworks}
      />

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        products={PRODUCT_MASTER}
        rules={RULES_CATALOG}
        onResetDemo={() => void handleResetDemo()}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${
            toast.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-900 text-white'
              : toast.kind === 'err'
              ? 'border-rose-300 bg-rose-900 text-white'
              : 'border-ink-200 bg-ink-900 text-white'
          }`}
        >
          {toast.kind === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-300" />
          ) : toast.kind === 'err' ? (
            <ShieldAlert className="h-4 w-4 flex-shrink-0 text-rose-300" />
          ) : (
            <Info className="h-4 w-4 flex-shrink-0 text-sky-300" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
