import { createWorker } from 'tesseract.js';
import type {
  BBox,
  CheckerSettings,
  OcrLineData,
  OcrSummary,
  ProductMaster,
  RuleFinding,
} from '../types';
import { matchProductFromText, runRuleEngine } from './ruleEngine';

export interface OcrProgressCallback {
  (stage: string, progress: number): void;
}

export interface FullCheckResult {
  ocrSummary: OcrSummary;
  matchedProduct: ProductMaster | null;
  matchConfidence: number;
  findings: RuleFinding[];
}

function median(values: number[]): number | undefined {
  if (!values.length) return undefined;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function toNormalizedBBox(
  bbox: { x0: number; y0: number; x1: number; y1: number },
  imgW: number,
  imgH: number
): BBox {
  return {
    x: Math.max(0, Math.min(100, (bbox.x0 / imgW) * 100)),
    y: Math.max(0, Math.min(100, (bbox.y0 / imgH) * 100)),
    w: Math.max(1, Math.min(100, ((bbox.x1 - bbox.x0) / imgW) * 100)),
    h: Math.max(1, Math.min(100, ((bbox.y1 - bbox.y0) / imgH) * 100)),
  };
}

/**
 * Crops the image into left/right halves (Front/Back panels) if aspect >= 1.15,
 * runs Tesseract.js OCR with full bounding-box geometry, and runs the deterministic rule engine.
 */
export async function analyzeArtworkImage(
  imageUrl: string,
  products: ProductMaster[],
  forcedProductCode?: string,
  onProgress?: OcrProgressCallback,
  settings?: CheckerSettings
): Promise<FullCheckResult> {
  const start = performance.now();
  onProgress?.('Loading artwork image…', 0.05);
  const img = await loadImage(imageUrl);
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;

  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text') {
        onProgress?.('Reading pack text & bounding boxes…', 0.15 + m.progress * 0.72);
      } else if (m.status) {
        onProgress?.(m.status, 0.12);
      }
    },
  });

  try {
    const isTwoPanel = imgW / Math.max(1, imgH) >= 1.12;
    const allLines: OcrLineData[] = [];
    let frontText = '';
    let backText = '';
    let confSum = 0;
    let confCount = 0;

    if (isTwoPanel) {
      const halfW = Math.floor(imgW / 2);

      // Front panel (left half)
      onProgress?.('Scanning Front panel…', 0.2);
      const frontCanvas = document.createElement('canvas');
      frontCanvas.width = halfW;
      frontCanvas.height = imgH;
      frontCanvas.getContext('2d')!.drawImage(img, 0, 0, halfW, imgH, 0, 0, halfW, imgH);
      const frontRes = await worker.recognize(frontCanvas);
      frontText = frontRes.data.text;

      for (const line of frontRes.data.lines ?? []) {
        const text = line.text.trim();
        if (!text) continue;
        allLines.push({
          text,
          confidence: line.confidence,
          panel: 'FRONT',
          bbox: toNormalizedBBox(line.bbox, imgW, imgH),
          pixelHeight: line.bbox.y1 - line.bbox.y0,
        });
        confSum += line.confidence;
        confCount += 1;
      }

      // Back panel (right half)
      onProgress?.('Scanning Back panel…', 0.55);
      const backCanvas = document.createElement('canvas');
      backCanvas.width = imgW - halfW;
      backCanvas.height = imgH;
      backCanvas.getContext('2d')!.drawImage(img, halfW, 0, imgW - halfW, imgH, 0, 0, imgW - halfW, imgH);
      const backRes = await worker.recognize(backCanvas);
      backText = backRes.data.text;

      for (const line of backRes.data.lines ?? []) {
        const text = line.text.trim();
        if (!text) continue;
        allLines.push({
          text,
          confidence: line.confidence,
          panel: 'BACK',
          bbox: toNormalizedBBox(
            {
              x0: line.bbox.x0 + halfW,
              y0: line.bbox.y0,
              x1: line.bbox.x1 + halfW,
              y1: line.bbox.y1,
            },
            imgW,
            imgH
          ),
          pixelHeight: line.bbox.y1 - line.bbox.y0,
        });
        confSum += line.confidence;
        confCount += 1;
      }
    } else {
      const fullRes = await worker.recognize(imageUrl);
      frontText = fullRes.data.text;
      backText = fullRes.data.text;
      for (const line of fullRes.data.lines ?? []) {
        const text = line.text.trim();
        if (!text) continue;
        allLines.push({
          text,
          confidence: line.confidence,
          panel: 'FRONT',
          bbox: toNormalizedBBox(line.bbox, imgW, imgH),
          pixelHeight: line.bbox.y1 - line.bbox.y0,
        });
        confSum += line.confidence;
        confCount += 1;
      }
    }

    const rawText = `${frontText}\n${backText}`.trim();

    // Estimate text heights on back panel for Rule 2.1 legibility check
    const backLines = allLines.filter((l) => l.panel === 'BACK');
    const ingHeadingIdx = backLines.findIndex((l) => /ingr[ea]d[ie]nt/i.test(l.text));
    const ingredientHeights: number[] = [];
    if (ingHeadingIdx >= 0) {
      for (let i = ingHeadingIdx + 1; i < Math.min(backLines.length, ingHeadingIdx + 4); i++) {
        if (/caution|direction|net\s*qty|mrp/i.test(backLines[i].text)) break;
        if (backLines[i].pixelHeight > 4 && backLines[i].text.length >= 6) {
          ingredientHeights.push(backLines[i].pixelHeight);
        }
      }
    }
    const mrpLine = backLines.find((l) => /mrp/i.test(l.text));
    const netQtyLine = backLines.find((l) => /net\s*qty/i.test(l.text));

    const ocrSummary: OcrSummary = {
      engine: 'tesseract.js',
      scannedAt: new Date().toISOString(),
      rawText,
      frontText,
      backText,
      durationMs: Math.round(performance.now() - start),
      meanConfidence: confCount > 0 ? Math.round((confSum / confCount) * 10) / 10 : 0,
      lines: allLines,
      ingredientMedianHeightPx: median(ingredientHeights),
      mrpHeightPx: mrpLine?.pixelHeight,
      netQtyHeightPx: netQtyLine?.pixelHeight,
    };

    onProgress?.('Running compliance rules…', 0.9);

    const matched = forcedProductCode
      ? {
          product: products.find((p) => p.productCode === forcedProductCode) ?? null,
          confidence: 1,
        }
      : matchProductFromText(rawText, products);

    let findings: RuleFinding[] = [];
    if (matched.product) {
      findings = runRuleEngine({
        fullText: rawText,
        frontText,
        backText,
        product: matched.product,
        lines: allLines,
        ingredientMedianHeightPx: ocrSummary.ingredientMedianHeightPx,
        mrpHeightPx: ocrSummary.mrpHeightPx,
        netQtyHeightPx: ocrSummary.netQtyHeightPx,
      });

      // Optional AI semantic claim paraphrase check (only if user configured a Gemini API key)
      if (settings?.aiProvider === 'GEMINI' && settings.aiApiKey.trim()) {
        onProgress?.('Running optional AI claim check…', 0.95);
        try {
          const aiFindings = await runOptionalGeminiClaimCheck(
            frontText,
            matched.product,
            settings
          );
          findings = [...findings, ...aiFindings];
        } catch {
          // Gracefully degrade — deterministic rules always remain authoritative
        }
      }
    }

    onProgress?.('Done', 1);
    return {
      ocrSummary,
      matchedProduct: matched.product,
      matchConfidence: matched.confidence,
      findings,
    };
  } finally {
    await worker.terminate();
  }
}

async function runOptionalGeminiClaimCheck(
  frontText: string,
  product: ProductMaster,
  settings: CheckerSettings
): Promise<RuleFinding[]> {
  const model = settings.aiModel || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(settings.aiApiKey.trim())}`;

  const prompt = `You are a cosmetics packaging compliance assistant.
Product: ${product.productName}
Approved claims (exact or equivalent meaning allowed under Rule 3.1): ${JSON.stringify(
    product.approvedClaims
  )}
Front panel text extracted from OCR:
"""
${frontText}
"""
Return STRICT JSON array of ONLY genuinely unapproved claims (paraphrases of approved claims are OK). Each item: {"claim": "...", "reason": "...", "ruleId": "3.1"|"3.2"|"3.3"}. Return [] if all claims are compliant.`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0, responseMimeType: 'application/json' },
    }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((item: { claim?: string; reason?: string; ruleId?: string }, i: number) => ({
    id: `f-ai-${i + 1}`,
    ruleId: item.ruleId || '3.1',
    ruleTitle: 'Only approved claims (or equivalents) allowed',
    errorType: 'UNAPPROVED_CLAIM',
    severity: 'MAJOR' as const,
    panel: 'FRONT' as const,
    detail: `AI claim review flagged "${item.claim ?? 'claim'}": ${item.reason ?? 'Not equivalent to approved claims'}`,
    found: item.claim,
    expected: product.approvedClaims.join('; '),
    source: 'AI_CLAIM_REVIEW' as const,
  }));
}
