import type {
  BBox,
  OcrLineData,
  PanelLocation,
  ProductMaster,
  RuleFinding,
} from '../types';

export const PROHIBITED_MEDICAL_WORDS = [
  'clinically proven',
  'cures',
  'cure',
  'treatment',
  'treat',
  'treats',
  'heal',
  'heals',
  'prevent',
  'prevents',
  'disease',
  'medicine',
  'medicinal',
];

export const PROHIBITED_ABSOLUTE_WORDS = [
  '100%',
  'guaranteed',
  'guarantee',
  'permanent',
  'permanently',
  'instant results',
  'miracle',
];

export const REQUIRED_HEADINGS = ['DIRECTIONS', 'INGREDIENTS', 'CAUTION'] as const;

export const RULE_TITLES: Record<string, string> = {
  '1.1': 'Product name must match product master',
  '1.2': 'Net quantity must match master and unit rules',
  '1.3': 'MRP must match product master',
  '1.4': '"Inclusive of all taxes" next to MRP',
  '1.5': 'Batch number labelled "Batch No."',
  '1.6': 'Manufacturing date (month and year)',
  '1.7': 'Expiry / "Use before" (month and year)',
  '1.8': 'Manufacturer name and full address incl. PIN',
  '1.9': 'Manufacturing licence number',
  '1.10': 'Customer care details (email or phone)',
  '1.11': 'Full ingredient list in exact master order',
  '1.12': 'Directions for use and cautions',
  '2.1': 'MRP & Net Qty must be >= ingredient text size',
  '2.2': 'Correct spelling of name, ingredients & headings',
  '3.1': 'Only approved claims (or equivalents) allowed',
  '3.2': 'No medical or therapeutic words',
  '3.3': 'No absolute or guarantee words',
  '4.1': '5-step sequential human approval required',
  '4.2': 'Rejection requires comment and returns to design',
  '4.3': 'New version restarts approvals from Step 1',
  '4.4': 'Uploader cannot approve own version',
  '4.5': 'Only one version "ready to print" at a time',
};

export interface RuleEngineInput {
  fullText: string;
  frontText: string;
  backText: string;
  product: ProductMaster;
  lines?: OcrLineData[];
  ingredientMedianHeightPx?: number;
  mrpHeightPx?: number;
  netQtyHeightPx?: number;
}

function normalize(str: string): string {
  return str
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripPunct(str: string): string {
  return str.toLowerCase().replace(/[^a-z0-9%+\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function levenshtein(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const dp: number[] = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 1; i <= s.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= t.length; j++) {
      const temp = dp[j];
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[t.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function findLineBBox(lines: OcrLineData[] | undefined, pattern: RegExp): BBox | undefined {
  if (!lines) return undefined;
  const hit = lines.find((l) => pattern.test(l.text));
  return hit?.bbox;
}

function mkFinding(
  idx: number,
  partial: Omit<RuleFinding, 'id' | 'ruleTitle'>
): RuleFinding {
  return {
    id: `f-${partial.ruleId}-${partial.errorType}-${idx}`,
    ruleTitle: RULE_TITLES[partial.ruleId] ?? `Rule ${partial.ruleId}`,
    ...partial,
  };
}

/**
 * Extracts clean text after a section heading inside the back panel.
 */
function extractSection(backText: string, headingRegex: RegExp, stopRegex: RegExp): string {
  const match = backText.match(headingRegex);
  if (!match || match.index === undefined) return '';
  const after = backText.slice(match.index + match[0].length);
  const stop = after.match(stopRegex);
  return (stop && stop.index !== undefined ? after.slice(0, stop.index) : after).trim();
}

/**
 * Finds which ProductMaster best matches the extracted text (used for unseen uploads).
 */
export function matchProductFromText(
  text: string,
  products: ProductMaster[]
): { product: ProductMaster | null; confidence: number } {
  const norm = stripPunct(text);
  let best: ProductMaster | null = null;
  let bestScore = 0;

  for (const p of products) {
    const pTokens = stripPunct(p.productName).split(' ').filter((w) => w.length > 2);
    let score = 0;
    if (norm.includes(stripPunct(p.productName))) {
      score += 10;
    }
    for (const token of pTokens) {
      if (norm.includes(token)) {
        score += 1.5;
      } else {
        // fuzzy check for misspellings like "Niacinamde"
        const words = norm.split(' ');
        if (words.some((w) => w.length >= 4 && similarity(w, token) >= 0.8)) {
          score += 1.1;
        }
      }
    }
    // boost by variant keywords
    const vTokens = stripPunct(p.variant).split(' ').filter((w) => w.length > 3);
    for (const vt of vTokens) {
      if (norm.includes(vt)) score += 0.4;
    }
    const maxPossible = 10 + pTokens.length * 1.5 + vTokens.length * 0.4;
    const normalized = score / Math.max(1, maxPossible);
    if (normalized > bestScore) {
      bestScore = normalized;
      best = p;
    }
  }

  return { product: bestScore >= 0.25 ? best : null, confidence: Math.min(1, bestScore) };
}

/**
 * Core deterministic pack-labelling rule engine.
 * Every finding explicitly references a rule ID from data/rules.md.
 */
export function runRuleEngine(input: RuleEngineInput): RuleFinding[] {
  const findings: RuleFinding[] = [];
  const { fullText, frontText, backText, product, lines } = input;
  const normFull = normalize(fullText);
  const normFront = normalize(frontText);
  const normBack = normalize(backText);
  const push = (partial: Omit<RuleFinding, 'id' | 'ruleTitle'>) =>
    findings.push(mkFinding(findings.length + 1, partial));

  // =========================================================================
  // 1.1 Product Name match + 2.2 Spelling of Product Name
  // =========================================================================
  const masterName = product.productName;
  const normMasterName = stripPunct(masterName);
  const normFrontClean = stripPunct(frontText);
  if (normFrontClean.includes(normMasterName) || stripPunct(fullText).includes(normMasterName)) {
    // exact match
  } else {
    // Check if it's a misspelling of the master product name (Rule 2.2) vs completely missing (Rule 1.1)
    const masterWords = normMasterName.split(' ').filter((w) => w.length > 0);
    const candidateWords = normFrontClean.split(' ');
    const misspelledPairs: Array<{ expected: string; found: string }> = [];

    for (const mw of masterWords) {
      if (mw.length <= 2) continue;
      if (candidateWords.includes(mw)) continue;
      const close = candidateWords.find(
        (cw) => cw.length >= 4 && Math.abs(cw.length - mw.length) <= 2 && similarity(cw, mw) >= 0.78
      );
      if (close) {
        misspelledPairs.push({ expected: mw, found: close });
      }
    }

    if (misspelledPairs.length > 0) {
      for (const pair of misspelledPairs) {
        // Recover original casing from product name
        const origWord =
          masterName.split(/\s+/).find((w) => stripPunct(w) === pair.expected) ?? pair.expected;
        const foundWord =
          frontText.split(/\s+/).find((w) => stripPunct(w) === pair.found) ?? pair.found;
        push({
          ruleId: '2.2',
          errorType: 'SPELLING_ERROR',
          severity: 'MAJOR',
          panel: 'FRONT',
          detail: `Product name misspelling on front panel: "${foundWord.replace(/[^a-zA-Z0-9%]/g, '')}" should be "${origWord}"`,
          expected: origWord,
          found: foundWord.replace(/[^a-zA-Z0-9%]/g, ''),
          bbox: findLineBBox(lines, new RegExp(pair.found, 'i')) ?? { x: 4, y: 20, w: 42, h: 12 },
          source: 'FUZZY_SPELLING',
        });
      }
    } else {
      push({
        ruleId: '1.1',
        errorType: 'MISSING_PRODUCT_NAME',
        severity: 'CRITICAL',
        panel: 'FRONT',
        detail: `Product name "${masterName}" not found on artwork`,
        expected: masterName,
        found: 'Not detected',
        source: 'DETERMINISTIC_RULE',
      });
    }
  }

  // =========================================================================
  // 1.2 Net Quantity (presence, exact number, exact unit)
  // =========================================================================
  const masterQtyMatch = product.netQuantity.match(/(\d+(?:\.\d+)?)\s*(ml|l|g|kg)/i);
  const expectedVal = masterQtyMatch ? Number(masterQtyMatch[1]) : NaN;
  const expectedUnit = masterQtyMatch ? masterQtyMatch[2].toLowerCase() : '';

  const qtyMatches = [
    ...fullText.matchAll(
      /(?:net\s*(?:qty|quantity|wt|weight|vol|volume)\s*[:\-]?\s*)?(\d+(?:\.\d+)?)\s*(ml|l|g|gm|gms|kg)\b/gi
    ),
  ].filter((m) => {
    const num = Number(m[1]);
    // Ignore percentages, years, prices, SPF numbers, and PIN codes
    return num > 0 && num < 5000 && !/^\d{4}$/.test(m[1]);
  });

  // Prefer explicit "Net Qty:" declaration if present
  const explicitNetQty = fullText.match(
    /net\s*(?:qty|quantity|wt|weight|vol|volume)\s*[:\-]?\s*(\d+(?:\.\d+)?)\s*(ml|l|g|gm|gms|kg)\b/i
  );

  const primaryQty = explicitNetQty ?? qtyMatches[0];
  if (!primaryQty) {
    push({
      ruleId: '1.2',
      errorType: 'MISSING_NET_QUANTITY',
      severity: 'CRITICAL',
      panel: 'BOTH',
      detail: `Net quantity declaration missing (expected "${product.netQuantity}")`,
      expected: product.netQuantity,
      found: 'Missing',
      bbox: { x: 54, y: 31, w: 38, h: 6 },
      source: 'DETERMINISTIC_RULE',
    });
  } else {
    const foundVal = Number(primaryQty[1]);
    let foundUnit = primaryQty[2].toLowerCase();
    if (foundUnit === 'gm' || foundUnit === 'gms') foundUnit = 'g';
    if (foundVal !== expectedVal || foundUnit !== expectedUnit) {
      const unitMismatchOnly = foundVal === expectedVal && foundUnit !== expectedUnit;
      push({
        ruleId: '1.2',
        errorType: 'NET_QUANTITY_MISMATCH',
        severity: 'CRITICAL',
        panel: 'BOTH',
        detail: unitMismatchOnly
          ? `Wrong net quantity unit: found "${foundVal} ${foundUnit}", expected "${product.netQuantity}" (${product.isLiquid ? 'liquids must be in ml/l' : 'solids/creams must be in g/kg'})`
          : `Net quantity mismatch: found "${foundVal} ${foundUnit}", expected "${product.netQuantity}"`,
        expected: product.netQuantity,
        found: `${foundVal} ${foundUnit}`,
        bbox: findLineBBox(lines, /net\s*qty/i) ?? { x: 54, y: 31, w: 28, h: 4 },
        source: 'DETERMINISTIC_RULE',
      });
    }
  }

  // =========================================================================
  // 1.3 MRP value match
  // =========================================================================
  const mrpRegex = /mrp\s*(?:rs\.?|inr|₹)?\s*[:\-]?\s*(\d+(?:[.,]\d{1,2})?)/i;
  const mrpMatch = backText.match(mrpRegex) ?? fullText.match(mrpRegex);
  if (!mrpMatch) {
    push({
      ruleId: '1.3',
      errorType: 'MISSING_MRP',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: `MRP declaration missing (expected "MRP Rs ${product.mrpInr.toFixed(2)}")`,
      expected: `MRP Rs ${product.mrpInr.toFixed(2)}`,
      found: 'Missing',
      bbox: { x: 54, y: 34, w: 38, h: 6 },
      source: 'DETERMINISTIC_RULE',
    });
  } else {
    const foundMrp = Number(mrpMatch[1].replace(',', ''));
    if (Math.abs(foundMrp - product.mrpInr) > 0.01) {
      push({
        ruleId: '1.3',
        errorType: 'MRP_MISMATCH',
        severity: 'CRITICAL',
        panel: 'BACK',
        detail: `MRP mismatch: artwork shows Rs ${foundMrp.toFixed(2)}, product master requires Rs ${product.mrpInr.toFixed(2)}`,
        expected: `MRP Rs ${product.mrpInr.toFixed(2)}`,
        found: `MRP Rs ${foundMrp.toFixed(2)}`,
        bbox: findLineBBox(lines, /mrp/i) ?? { x: 54, y: 34, w: 28, h: 4 },
        source: 'DETERMINISTIC_RULE',
      });
    }
  }

  // =========================================================================
  // 1.4 "Inclusive of all taxes" next to MRP
  // =========================================================================
  const hasInclTaxes = /inclusive\s+of\s+all\s+taxes/i.test(normFull);
  if (!hasInclTaxes) {
    push({
      ruleId: '1.4',
      errorType: 'MISSING_INCLUSIVE_TAXES',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory "Inclusive of all taxes" text next to the MRP',
      expected: '(Inclusive of all taxes)',
      found: 'Missing',
      bbox: findLineBBox(lines, /mrp/i) ?? { x: 54, y: 34, w: 32, h: 4 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.5 Batch number
  // =========================================================================
  const hasBatch = /batch\s*no\.?\s*[:\-]?\s*[a-z0-9\-\/]+/i.test(fullText);
  if (!hasBatch) {
    push({
      ruleId: '1.5',
      errorType: 'MISSING_BATCH_NO',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory "Batch No." declaration',
      expected: 'Batch No.: <code/number>',
      found: 'Missing',
      bbox: { x: 54, y: 36, w: 36, h: 5 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.6 Manufacturing date (month & year)
  // =========================================================================
  const hasMfgDate =
    /(?:mfg\.?|mfd\.?|manufacturing)\s*date\s*[:\-]?\s*(?:[a-z]{3,9}[\s\-\/]+|\d{1,2}[\-\/])\d{2,4}/i.test(
      fullText
    );
  if (!hasMfgDate) {
    push({
      ruleId: '1.6',
      errorType: 'MISSING_MFG_DATE',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory Manufacturing date (month and year)',
      expected: 'Mfg. Date: MM/YYYY',
      found: 'Missing',
      bbox: { x: 54, y: 38, w: 36, h: 5 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.7 Expiry / Use before (month & year)
  // =========================================================================
  const hasExpiry =
    /(?:use\s*before|expiry|exp\.?\s*date|best\s*before)\s*[:\-]?\s*(?:[a-z]{3,9}[\s\-\/]+|\d{1,2}[\-\/])\d{2,4}/i.test(
      fullText
    );
  if (!hasExpiry) {
    push({
      ruleId: '1.7',
      errorType: 'MISSING_EXPIRY',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory Expiry / "Use before" date (month and year)',
      expected: 'Use before: MM/YYYY',
      found: 'Missing',
      bbox: { x: 54, y: 40, w: 34, h: 4 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.8 Manufacturer name and full address incl. 6-digit PIN
  // =========================================================================
  const mfgAddrMatch = backText.match(
    /manufactured\s*by\s*[:\-]?([\s\S]{0,220}?)(?:mfg\.?\s*lic|marketed\s*by|customer\s*care|$)/i
  );
  if (!mfgAddrMatch) {
    push({
      ruleId: '1.8',
      errorType: 'MISSING_MANUFACTURER',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing manufacturer name and full address (including 6-digit PIN code)',
      expected: 'Manufactured by: <Name>, <Full Address>, <6-digit PIN>',
      found: 'Missing',
      bbox: { x: 53, y: 45, w: 42, h: 5 },
      source: 'DETERMINISTIC_RULE',
    });
  } else if (!/\b\d{6}\b/.test(mfgAddrMatch[1])) {
    push({
      ruleId: '1.8',
      errorType: 'MISSING_MANUFACTURER_PIN',
      severity: 'MAJOR',
      panel: 'BACK',
      detail: 'Manufacturer address is missing a valid 6-digit PIN code',
      expected: 'Full address including 6-digit PIN code',
      found: mfgAddrMatch[1].trim().slice(0, 80),
      bbox: findLineBBox(lines, /manufactured\s*by/i) ?? { x: 53, y: 45, w: 42, h: 5 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.9 Manufacturing licence number
  // =========================================================================
  const hasMfgLic = /mfg\.?\s*lic\.?\s*(?:no\.?)?\s*[:\-]?\s*[a-z0-9\/\-]{4,}/i.test(fullText);
  if (!hasMfgLic) {
    push({
      ruleId: '1.9',
      errorType: 'MISSING_MFG_LICENCE',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory Manufacturing licence number ("Mfg. Lic. No.")',
      expected: 'Mfg. Lic. No.: <licence number>',
      found: 'Missing',
      bbox: { x: 53, y: 49, w: 36, h: 4 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.10 Customer care details (email or phone)
  // =========================================================================
  const hasEmail = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(fullText);
  const hasPhone = /(?:\+?\d[\d\s\-]{7,}\d)/.test(
    backText.match(/customer\s*care[\s\S]{0,120}/i)?.[0] ?? ''
  );
  const hasCareSection = /customer\s*care/i.test(fullText);
  if (!hasCareSection && !hasEmail) {
    push({
      ruleId: '1.10',
      errorType: 'MISSING_CUSTOMER_CARE',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Missing mandatory Customer care details (email and/or phone number)',
      expected: 'Customer care email or phone number',
      found: 'Missing',
      bbox: { x: 53, y: 53, w: 40, h: 4 },
      source: 'DETERMINISTIC_RULE',
    });
  } else if (!hasEmail && !hasPhone) {
    push({
      ruleId: '1.10',
      errorType: 'INCOMPLETE_CUSTOMER_CARE',
      severity: 'MAJOR',
      panel: 'BACK',
      detail: 'Customer care section present, but neither email nor phone number was detected',
      expected: 'Valid email or phone number',
      found: 'Incomplete',
      bbox: findLineBBox(lines, /customer\s*care/i) ?? { x: 53, y: 53, w: 40, h: 4 },
      source: 'DETERMINISTIC_RULE',
    });
  }

  // =========================================================================
  // 1.11 Full ingredient list in exact order + 2.2 Ingredient spelling
  // =========================================================================
  const ingSection = extractSection(
    backText,
    /ingr[ea]di?e?nt[s]?\s*[:\-]?/i,
    /(?:caution|warning|net\s*qty|mrp|batch|manufactured|directions)/i
  );

  if (!ingSection) {
    push({
      ruleId: '1.11',
      errorType: 'MISSING_INGREDIENT_LIST',
      severity: 'CRITICAL',
      panel: 'BACK',
      detail: 'Full ingredient list section not found on back panel',
      expected: product.ingredientsInOrder.join(', '),
      found: 'Missing',
      bbox: { x: 53, y: 17, w: 42, h: 8 },
      source: 'DETERMINISTIC_RULE',
    });
  } else {
    const cleanedIngText = ingSection.replace(/\n/g, ' ').replace(/\.$/, '').trim();
    const parsedArtworkIngs = cleanedIngText
      .split(/[,;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);

    const matchedIndices: number[] = [];
    const missingIngredients: string[] = [];

    for (const masterIng of product.ingredientsInOrder) {
      const mClean = stripPunct(masterIng);
      // 1. Exact match
      const exactIdx = parsedArtworkIngs.findIndex(
        (ai) => stripPunct(ai) === mClean || stripPunct(ai).includes(mClean)
      );
      if (exactIdx !== -1) {
        matchedIndices.push(exactIdx);
        continue;
      }

      // 2. Fuzzy match (catches misspellings like "Niacinamde" instead of "Niacinamide")
      let bestIdx = -1;
      let bestSim = 0;
      for (let i = 0; i < parsedArtworkIngs.length; i++) {
        const sim = similarity(stripPunct(parsedArtworkIngs[i]), mClean);
        if (sim > bestSim) {
          bestSim = sim;
          bestIdx = i;
        }
      }

      if (bestIdx !== -1 && bestSim >= 0.78) {
        matchedIndices.push(bestIdx);
        push({
          ruleId: '2.2',
          errorType: 'SPELLING_ERROR',
          severity: 'MAJOR',
          panel: 'BACK',
          detail: `Ingredient misspelling: found "${parsedArtworkIngs[bestIdx]}", expected "${masterIng}"`,
          expected: masterIng,
          found: parsedArtworkIngs[bestIdx],
          bbox: findLineBBox(lines, new RegExp(parsedArtworkIngs[bestIdx].slice(0, 6), 'i')) ?? {
            x: 53,
            y: 17,
            w: 42,
            h: 6,
          },
          source: 'FUZZY_SPELLING',
        });
      } else {
        missingIngredients.push(masterIng);
      }
    }

    if (missingIngredients.length > 0) {
      for (const missing of missingIngredients) {
        push({
          ruleId: '1.11',
          errorType: 'MISSING_INGREDIENT',
          severity: 'CRITICAL',
          panel: 'BACK',
          detail: `Missing ingredient from master list: "${missing}"`,
          expected: missing,
          found: 'Not listed on pack',
          bbox: findLineBBox(lines, /ingredients/i) ?? { x: 53, y: 17, w: 42, h: 6 },
          source: 'DETERMINISTIC_RULE',
        });
      }
    }

    // Check order of matched ingredients
    for (let i = 1; i < matchedIndices.length; i++) {
      if (matchedIndices[i] < matchedIndices[i - 1]) {
        push({
          ruleId: '1.11',
          errorType: 'INGREDIENT_ORDER_MISMATCH',
          severity: 'CRITICAL',
          panel: 'BACK',
          detail: `Ingredients are not in the exact descending order required by the product master`,
          expected: product.ingredientsInOrder.join('; '),
          found: parsedArtworkIngs.join('; '),
          bbox: findLineBBox(lines, /ingredients/i) ?? { x: 53, y: 17, w: 42, h: 6 },
          source: 'DETERMINISTIC_RULE',
        });
        break;
      }
    }
  }

  // =========================================================================
  // 1.12 Directions & Caution + 2.2 Section heading spelling
  // =========================================================================
  const backTokens = backText
    .split(/[\s\n:.,]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 5);

  for (const heading of REQUIRED_HEADINGS) {
    const exactHeadingPresent = new RegExp(`\\b${heading}\\b`, 'i').test(backText);
    if (!exactHeadingPresent) {
      const fuzzyHeading = backTokens.find(
        (tok) =>
          tok.toUpperCase() === tok &&
          Math.abs(tok.length - heading.length) <= 2 &&
          similarity(tok, heading) >= 0.78
      );
      if (fuzzyHeading) {
        push({
          ruleId: '2.2',
          errorType: 'SPELLING_ERROR',
          severity: 'MAJOR',
          panel: 'BACK',
          detail: `Section heading misspelling: "${fuzzyHeading}" should be "${heading}"`,
          expected: heading,
          found: fuzzyHeading,
          bbox: findLineBBox(lines, new RegExp(fuzzyHeading, 'i')) ?? { x: 53, y: 9, w: 15, h: 4 },
          source: 'FUZZY_SPELLING',
        });
      } else if (heading === 'DIRECTIONS') {
        push({
          ruleId: '1.12',
          errorType: 'MISSING_DIRECTIONS',
          severity: 'CRITICAL',
          panel: 'BACK',
          detail: 'Missing mandatory "DIRECTIONS" for use section',
          expected: 'DIRECTIONS section',
          found: 'Missing',
          bbox: { x: 53, y: 9, w: 30, h: 6 },
          source: 'DETERMINISTIC_RULE',
        });
      } else if (heading === 'CAUTION') {
        push({
          ruleId: '1.12',
          errorType: 'MISSING_CAUTION',
          severity: 'CRITICAL',
          panel: 'BACK',
          detail: 'Missing mandatory "CAUTION" section',
          expected: 'CAUTION section',
          found: 'Missing',
          bbox: { x: 53, y: 24, w: 30, h: 6 },
          source: 'DETERMINISTIC_RULE',
        });
      }
    }
  }

  // =========================================================================
  // 2.1 Legibility: MRP and Net Qty >= ingredient text height
  // =========================================================================
  if (
    input.ingredientMedianHeightPx &&
    input.ingredientMedianHeightPx > 0 &&
    input.mrpHeightPx &&
    input.mrpHeightPx > 0
  ) {
    const ratio = input.mrpHeightPx / input.ingredientMedianHeightPx;
    if (ratio < 0.85) {
      push({
        ruleId: '2.1',
        errorType: 'MRP_TOO_SMALL',
        severity: 'CRITICAL',
        panel: 'BACK',
        detail: `MRP text height (~${input.mrpHeightPx.toFixed(1)}px) is smaller than ingredient list text (~${input.ingredientMedianHeightPx.toFixed(1)}px) — ${Math.round(ratio * 100)}% of minimum required height`,
        expected: `>= ${input.ingredientMedianHeightPx.toFixed(1)}px`,
        found: `${input.mrpHeightPx.toFixed(1)}px`,
        bbox: findLineBBox(lines, /mrp/i) ?? { x: 54, y: 34, w: 12, h: 3 },
        source: 'OCR_GEOMETRY',
      });
    }
  }

  if (
    input.ingredientMedianHeightPx &&
    input.ingredientMedianHeightPx > 0 &&
    input.netQtyHeightPx &&
    input.netQtyHeightPx > 0
  ) {
    const ratio = input.netQtyHeightPx / input.ingredientMedianHeightPx;
    if (ratio < 0.85) {
      push({
        ruleId: '2.1',
        errorType: 'NET_QTY_TOO_SMALL',
        severity: 'CRITICAL',
        panel: 'BACK',
        detail: `Net quantity text height (~${input.netQtyHeightPx.toFixed(1)}px) is smaller than ingredient list text (~${input.ingredientMedianHeightPx.toFixed(1)}px)`,
        expected: `>= ${input.ingredientMedianHeightPx.toFixed(1)}px`,
        found: `${input.netQtyHeightPx.toFixed(1)}px`,
        bbox: findLineBBox(lines, /net\s*qty/i) ?? { x: 54, y: 31, w: 14, h: 3 },
        source: 'OCR_GEOMETRY',
      });
    }
  }

  // =========================================================================
  // 3.1, 3.2, 3.3 Claims check (bullet points on front panel + banned terms)
  // =========================================================================
  const frontLines = frontText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const bulletClaims = frontLines
    .filter((l) => /^[•\-\*·▪]/.test(l))
    .map((l) => l.replace(/^[•\-\*·▪]\s*/, '').trim())
    .filter((l) => l.length > 2);

  const approvedNorms = product.approvedClaims.map((c) => stripPunct(c));
  const checkClaimText = bulletClaims.length > 0 ? bulletClaims : [frontText];

  const flaggedMedWords = new Set<string>();
  const flaggedAbsWords = new Set<string>();

  for (const claim of checkClaimText) {
    const cNorm = normalize(claim);
    const isDirectlyApproved = approvedNorms.some(
      (a) => stripPunct(claim) === a || similarity(stripPunct(claim), a) >= 0.82
    );

    // Check 3.2 medical / therapeutic words
    for (const word of PROHIBITED_MEDICAL_WORDS) {
      const re = new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(cNorm) && !flaggedMedWords.has(claim)) {
        // Exception: "unless listed as approved"
        if (approvedNorms.some((a) => re.test(a))) continue;
        flaggedMedWords.add(claim);
        push({
          ruleId: '3.2',
          errorType: 'PROHIBITED_CLAIM',
          severity: 'CRITICAL',
          panel: 'FRONT',
          detail:
            bulletClaims.length > 0
              ? `Prohibited medical/therapeutic claim ("${word}"): "${claim}"`
              : `Prohibited medical/therapeutic word "${word}" detected on front panel`,
          expected: `Only approved claims: ${product.approvedClaims.join('; ')}`,
          found: bulletClaims.length > 0 ? claim : word,
          bbox: findLineBBox(lines, new RegExp(word, 'i')) ?? { x: 4, y: 48, w: 30, h: 4 },
          source: 'DETERMINISTIC_RULE',
        });
        break;
      }
    }

    // Check 3.3 absolute / guarantee words
    for (const word of PROHIBITED_ABSOLUTE_WORDS) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = word.endsWith('%')
        ? new RegExp(escaped, 'i')
        : new RegExp(`\\b${escaped}\\b`, 'i');
      if (re.test(cNorm) && !flaggedAbsWords.has(claim)) {
        if (approvedNorms.some((a) => re.test(a))) continue;
        flaggedAbsWords.add(claim);
        push({
          ruleId: '3.3',
          errorType: 'PROHIBITED_CLAIM',
          severity: 'CRITICAL',
          panel: 'FRONT',
          detail:
            bulletClaims.length > 0
              ? `Prohibited absolute/guarantee claim ("${word}"): "${claim}"`
              : `Prohibited absolute/guarantee word "${word}" detected on front panel`,
          expected: `Only approved claims: ${product.approvedClaims.join('; ')}`,
          found: bulletClaims.length > 0 ? claim : word,
          bbox: findLineBBox(lines, re) ?? { x: 4, y: 52, w: 30, h: 4 },
          source: 'DETERMINISTIC_RULE',
        });
        break;
      }
    }

    // Check 3.1 unapproved claims (for bullet lines not already flagged by 3.2/3.3)
    if (
      bulletClaims.length > 0 &&
      !isDirectlyApproved &&
      !flaggedMedWords.has(claim) &&
      !flaggedAbsWords.has(claim)
    ) {
      // Lightweight token overlap check against approved claims for paraphrase tolerance
      const claimTokens = new Set(stripPunct(claim).split(' ').filter((w) => w.length > 3));
      const hasSemanticOverlap = approvedNorms.some((app) => {
        const appTokens = app.split(' ').filter((w) => w.length > 3);
        const shared = appTokens.filter((t) => claimTokens.has(t));
        return appTokens.length > 0 && shared.length / appTokens.length >= 0.5;
      });
      if (!hasSemanticOverlap) {
        push({
          ruleId: '3.1',
          errorType: 'UNAPPROVED_CLAIM',
          severity: 'MAJOR',
          panel: 'FRONT',
          detail: `Claim not found in approved claims list: "${claim}"`,
          expected: product.approvedClaims.join('; '),
          found: claim,
          bbox: findLineBBox(lines, new RegExp(claim.slice(0, 12), 'i')) ?? {
            x: 4,
            y: 44,
            w: 32,
            h: 4,
          },
          source: 'DETERMINISTIC_RULE',
        });
      }
    }
  }

  return findings;
}

export function getLocationLabel(panel: PanelLocation): string {
  switch (panel) {
    case 'FRONT':
      return 'Front panel';
    case 'BACK':
      return 'Back panel';
    case 'BOTH':
      return 'Front & Back';
    default:
      return 'Pack';
  }
}
