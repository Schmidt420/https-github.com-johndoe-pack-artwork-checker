import React, { useState } from 'react';
import { X, RotateCcw, BookOpen, Database, Sparkles } from 'lucide-react';
import type { CheckerSettings, ProductMaster, RuleDefinition } from '../types';

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  settings: CheckerSettings;
  onSaveSettings: (s: CheckerSettings) => void;
  products: ProductMaster[];
  rules: RuleDefinition[];
  onResetDemo: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  settings,
  onSaveSettings,
  products,
  rules,
  onResetDemo,
}) => {
  const [tab, setTab] = useState<'AI' | 'MASTER' | 'RULES'>('RULES');
  const [draft, setDraft] = useState<CheckerSettings>(settings);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-ink-200 px-6 py-4">
          <h2 className="font-serif text-xl font-medium text-ink-900">
            Rules, Product Master &amp; Checker Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 border-b border-ink-200 bg-ink-50/70 px-6 py-2">
          <button
            type="button"
            onClick={() => setTab('RULES')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === 'RULES' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5" /> Rules Sheet ({rules.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('MASTER')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === 'MASTER' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <Database className="h-3.5 w-3.5" /> Product Master ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('AI')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
              tab === 'AI' ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-900'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" /> Hybrid AI Settings
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {tab === 'RULES' && (
            <div className="space-y-2">
              <p className="mb-3 text-xs text-ink-500">
                Loaded directly from <code className="rounded bg-ink-100 px-1 py-0.5 font-mono">data/rules.md</code>. Every automated finding cites one of these rule IDs.
              </p>
              {rules.map((r) => (
                <div
                  key={r.id}
                  className="flex items-start gap-3 rounded-lg border border-ink-200/80 bg-white px-3.5 py-2.5 text-xs"
                >
                  <span className="mt-0.5 w-10 flex-shrink-0 rounded bg-brand-50 px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold text-brand-700">
                    {r.id}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-ink-900">{r.title}</span>
                      <span className="rounded bg-ink-100 px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wide text-ink-500">
                        {r.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-ink-600">{r.description}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'MASTER' && (
            <div className="space-y-3">
              <p className="text-xs text-ink-500">
                Source of truth loaded from <code className="rounded bg-ink-100 px-1 py-0.5 font-mono">data/product_master.csv</code>.
              </p>
              {products.map((p) => (
                <div key={p.productCode} className="rounded-xl border border-ink-200 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] font-semibold text-brand-700">
                        {p.productCode}
                      </span>
                      <h3 className="text-sm font-semibold text-ink-900">{p.productName}</h3>
                      <p className="text-ink-500">{p.variant}</p>
                    </div>
                    <div className="text-right font-mono">
                      <p className="font-semibold text-ink-900">MRP ₹{p.mrpInr}</p>
                      <p className="text-ink-500">
                        {p.netQuantity} ({p.isLiquid ? 'liquid' : 'solid/cream'})
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-2 border-t border-ink-100 pt-2.5 sm:grid-cols-2">
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                        Ingredients (exact order)
                      </span>
                      <p className="mt-0.5 text-ink-700">{p.ingredientsInOrder.join(' → ')}</p>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-ink-400">
                        Approved claims
                      </span>
                      <ul className="mt-0.5 list-inside list-disc text-ink-700">
                        {p.approvedClaims.map((c) => (
                          <li key={c}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'AI' && (
            <div className="space-y-4 text-xs">
              <div className="rounded-xl border border-ink-200 bg-ink-50/70 p-4">
                <h3 className="text-sm font-semibold text-ink-900">
                  Fixed Rules vs. Optional AI Design
                </h3>
                <p className="mt-1 leading-relaxed text-ink-600">
                  Mandatory legal checks (MRP, net quantity &amp; unit, batch, dates, manufacturer PIN, licence, ingredient list order, banned medical/guarantee words, font height ratios, and exact workflow permissions) run <strong>100% deterministically</strong> — zero hallucinations, instant, reproducible, and auditable.
                </p>
                <p className="mt-2 leading-relaxed text-ink-600">
                  Only <strong>semantic claim paraphrasing</strong> (Rule 3.1: “does this novel marketing line mean the same as an approved claim?”) benefits from an LLM. You can optionally connect a Gemini API key below (stored only in your browser&apos;s <code className="font-mono">localStorage</code>).
                </p>
              </div>

              <div className="space-y-3 rounded-xl border border-ink-200 p-4">
                <label className="block font-semibold text-ink-800">Optional AI Claim Checker</label>
                <select
                  value={draft.aiProvider}
                  onChange={(e) =>
                    setDraft({ ...draft, aiProvider: e.target.value as 'NONE' | 'GEMINI' })
                  }
                  className="w-full rounded-lg border border-ink-200 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none"
                >
                  <option value="NONE">Off — 100% deterministic rules + Tesseract.js OCR</option>
                  <option value="GEMINI">Google Gemini API (for semantic paraphrase review)</option>
                </select>

                {draft.aiProvider === 'GEMINI' && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-ink-600">Gemini API Key (local only)</label>
                      <input
                        type="password"
                        value={draft.aiApiKey}
                        onChange={(e) => setDraft({ ...draft, aiApiKey: e.target.value })}
                        placeholder="AIza…"
                        className="w-full rounded-lg border border-ink-200 px-3 py-2 font-mono text-xs focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-ink-600">Model</label>
                      <input
                        type="text"
                        value={draft.aiModel}
                        onChange={(e) => setDraft({ ...draft, aiModel: e.target.value })}
                        placeholder="gemini-2.0-flash"
                        className="w-full rounded-lg border border-ink-200 px-3 py-2 font-mono text-xs focus:border-brand-600 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveSettings(draft);
                      onClose();
                    }}
                    className="rounded-lg bg-brand-700 px-4 py-2 text-xs font-medium text-white hover:bg-brand-600"
                  >
                    Save settings
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-4">
                <div>
                  <p className="font-semibold text-rose-900">Reset demo workspace</p>
                  <p className="text-rose-700">
                    Restores the original A01–A12 + A02_v2 dataset and fresh SHA-256 audit log.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onResetDemo();
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset data
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
