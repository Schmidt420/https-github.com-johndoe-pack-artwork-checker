import type {
  ArtworkRecord,
  AuditEvent,
  ProductMaster,
  RuleDefinition,
  UserPersona,
} from '../types';
import { buildAuditChain, type NewAuditEventInput } from '../engine/auditChain';
import { runRuleEngine } from '../engine/ruleEngine';
import { APPROVAL_STEPS } from '../engine/workflow';

export const USER_PERSONAS: UserPersona[] = [
  {
    id: 'u-designer',
    name: 'Aarav Mehta',
    email: 'aarav.mehta@packproof.demo',
    role: 'DESIGNER',
    roleLabel: 'Designer (Uploader)',
    initials: 'AM',
    color: 'bg-slate-700',
  },
  {
    id: 'u-design-lead',
    name: 'Meera Iyer',
    email: 'meera.iyer@packproof.demo',
    role: 'DESIGN_LEAD',
    roleLabel: 'Design Lead',
    initials: 'MI',
    color: 'bg-indigo-700',
  },
  {
    id: 'u-brand',
    name: 'Rohan Kapoor',
    email: 'rohan.kapoor@packproof.demo',
    role: 'BRAND_MANAGER',
    roleLabel: 'Brand Manager',
    initials: 'RK',
    color: 'bg-emerald-700',
  },
  {
    id: 'u-regulatory',
    name: 'Dr. Ananya Nair',
    email: 'ananya.nair@packproof.demo',
    role: 'REGULATORY',
    roleLabel: 'Regulatory',
    initials: 'AN',
    color: 'bg-amber-700',
  },
  {
    id: 'u-quality',
    name: 'Vikram Joshi',
    email: 'vikram.joshi@packproof.demo',
    role: 'QUALITY',
    roleLabel: 'Quality',
    initials: 'VJ',
    color: 'bg-cyan-700',
  },
  {
    id: 'u-vendor',
    name: 'Sunil Verma',
    email: 'sunil.verma@sunlineprint.demo',
    role: 'PRINT_VENDOR',
    roleLabel: 'Print Vendor',
    initials: 'SV',
    color: 'bg-rose-700',
  },
];

export const PRODUCT_MASTER: ProductMaster[] = [
  {
    productCode: 'P1',
    productName: 'Red Vine Face Serum',
    variant: 'with Resveratrol & Niacinamide',
    netQuantity: '30 ml',
    mrpInr: 649,
    ingredientsInOrder: [
      'Aqua',
      'Glycerin',
      'Niacinamide',
      'Vitis Vinifera (Red Vine) Extract',
      'Resveratrol',
      'Sodium Hyaluronate',
      'Phenoxyethanol',
      'Ethylhexylglycerin',
    ],
    approvedClaims: [
      'Boosts radiance',
      'Lightweight, non-sticky',
      'Suitable for all skin types',
    ],
    isLiquid: true,
  },
  {
    productCode: 'P2',
    productName: 'Rosemary Hair Growth Oil',
    variant: 'with Biotin & Castor Oil',
    netQuantity: '200 ml',
    mrpInr: 449,
    ingredientsInOrder: [
      'Ricinus Communis (Castor) Seed Oil',
      'Rosmarinus Officinalis (Rosemary) Leaf Oil',
      'Cocos Nucifera Oil',
      'Biotin',
      'Tocopherol',
    ],
    approvedClaims: [
      'Nourishes the scalp',
      'Reduces hair breakage',
      'Non-greasy formula',
    ],
    isLiquid: true,
  },
  {
    productCode: 'P3',
    productName: '10% Niacinamide Face Serum',
    variant: 'with Zinc',
    netQuantity: '30 ml',
    mrpInr: 549,
    ingredientsInOrder: [
      'Aqua',
      'Niacinamide',
      'Zinc PCA',
      'Glycerin',
      'Pentylene Glycol',
      'Xanthan Gum',
      'Phenoxyethanol',
    ],
    approvedClaims: [
      'Helps reduce the look of pores',
      'Controls excess oil',
      'Fragrance free',
    ],
    isLiquid: true,
  },
  {
    productCode: 'P4',
    productName: 'Matte Sunscreen SPF 50',
    variant: 'PA++++, broad spectrum',
    netQuantity: '50 g',
    mrpInr: 499,
    ingredientsInOrder: [
      'Aqua',
      'Ethylhexyl Methoxycinnamate',
      'Zinc Oxide',
      'Titanium Dioxide',
      'Glycerin',
      'Silica',
      'Niacinamide',
      'Phenoxyethanol',
    ],
    approvedClaims: ['SPF 50 PA++++', 'No white cast', 'Matte finish'],
    isLiquid: false,
  },
  {
    productCode: 'P5',
    productName: 'Korean Rice Face Wash',
    variant: 'with Rice Water',
    netQuantity: '100 ml',
    mrpInr: 349,
    ingredientsInOrder: [
      'Aqua',
      'Sodium Cocoyl Glycinate',
      'Oryza Sativa (Rice) Extract',
      'Glycerin',
      'Cocamidopropyl Betaine',
      'Sodium Benzoate',
    ],
    approvedClaims: ['Gentle daily cleanser', 'Soap free', 'Leaves skin soft'],
    isLiquid: true,
  },
  {
    productCode: 'P6',
    productName: 'Hyaluronic Moisturiser',
    variant: '72-hour hydration',
    netQuantity: '50 g',
    mrpInr: 449,
    ingredientsInOrder: [
      'Aqua',
      'Glycerin',
      'Sodium Hyaluronate',
      'Squalane',
      'Cetearyl Alcohol',
      'Ceramide NP',
      'Phenoxyethanol',
    ],
    approvedClaims: [
      'Long-lasting hydration',
      'Lightweight gel-cream',
      'Dermatologically tested',
    ],
    isLiquid: false,
  },
  {
    productCode: 'P7',
    productName: 'Rosemary Anti Hair Fall Shampoo',
    variant: 'with Biotin',
    netQuantity: '200 ml',
    mrpInr: 399,
    ingredientsInOrder: [
      'Aqua',
      'Sodium Laureth Sulfate',
      'Cocamidopropyl Betaine',
      'Rosmarinus Officinalis Leaf Extract',
      'Biotin',
      'Panthenol',
      'Sodium Chloride',
      'Sodium Benzoate',
    ],
    approvedClaims: [
      'Strengthens hair',
      'Reduces hair fall due to breakage',
      'Sulphate-mild formula',
    ],
    isLiquid: true,
  },
  {
    productCode: 'P8',
    productName: 'Vitamin C Day Cream',
    variant: 'with Kakadu Plum',
    netQuantity: '50 g',
    mrpInr: 499,
    ingredientsInOrder: [
      'Aqua',
      'Glycerin',
      'Ascorbyl Glucoside',
      'Terminalia Ferdinandiana Fruit Extract',
      'Cetearyl Alcohol',
      'Tocopherol',
      'Phenoxyethanol',
    ],
    approvedClaims: ['Brightens dull skin', 'Even-looking tone', 'For daily use'],
    isLiquid: false,
  },
];

export const RULES_CATALOG: RuleDefinition[] = [
  { id: '1.1', category: 'MANDATORY', title: 'Product name', description: 'Must match the product master.' },
  { id: '1.2', category: 'MANDATORY', title: 'Net quantity', description: 'Number + unit. Liquids in ml/l, creams/gels/solids in g/kg. Must match master exactly.' },
  { id: '1.3', category: 'MANDATORY', title: 'MRP', description: 'Written as "MRP Rs X" (or ₹X), must match the master.' },
  { id: '1.4', category: 'MANDATORY', title: '"Inclusive of all taxes"', description: 'Must appear next to the MRP.' },
  { id: '1.5', category: 'MANDATORY', title: 'Batch number', description: 'Labelled "Batch No.".' },
  { id: '1.6', category: 'MANDATORY', title: 'Manufacturing date', description: 'Month and year.' },
  { id: '1.7', category: 'MANDATORY', title: 'Expiry / Use before', description: '"Use before" or "Expiry" with month and year.' },
  { id: '1.8', category: 'MANDATORY', title: 'Manufacturer details', description: 'Manufacturer name and full address including 6-digit PIN code.' },
  { id: '1.9', category: 'MANDATORY', title: 'Manufacturing licence number', description: 'Must display Mfg. Lic. No.' },
  { id: '1.10', category: 'MANDATORY', title: 'Customer care details', description: 'Email or phone, preferably both.' },
  { id: '1.11', category: 'MANDATORY', title: 'Full ingredient list', description: 'Every ingredient in product master, in the exact same order.' },
  { id: '1.12', category: 'MANDATORY', title: 'Directions & cautions', description: 'Must include directions for use and cautions.' },
  { id: '2.1', category: 'LEGIBILITY', title: 'Minimum text size', description: 'MRP and net quantity must be printed at least as large as the ingredient list text.' },
  { id: '2.2', category: 'LEGIBILITY', title: 'Spelling accuracy', description: 'Product name, ingredient names and section headings must be spelled correctly.' },
  { id: '3.1', category: 'CLAIMS', title: 'Approved claims only', description: 'Only claims listed under approved_claims in product master, or equivalent wording.' },
  { id: '3.2', category: 'CLAIMS', title: 'No medical/therapeutic words', description: 'Never allow: cure, cures, treat, treatment, heal, prevent, disease, medicine, clinically proven.' },
  { id: '3.3', category: 'CLAIMS', title: 'No absolute/guarantee words', description: 'Never allow: 100%, guaranteed, permanent, instant results, miracle.' },
  { id: '4.1', category: 'WORKFLOW', title: '5-step ordered sign-off', description: 'Ready to print requires Design lead → Brand manager → Regulatory → Quality → Print vendor in order.' },
  { id: '4.2', category: 'WORKFLOW', title: 'Required rejection comment', description: 'Any rejection returns artwork to Design with a mandatory comment.' },
  { id: '4.3', category: 'WORKFLOW', title: 'Version restart', description: 'Uploading a new version restarts approvals from Step 1.' },
  { id: '4.4', category: 'WORKFLOW', title: 'No self-approval', description: 'The person who uploaded a version cannot approve it.' },
  { id: '4.5', category: 'WORKFLOW', title: 'Single ready-to-print version', description: 'Only one version of an artwork can be "ready to print" at a time.' },
];

interface SeedArtworkSpec {
  code: string;
  productCode: string;
  fileName: string;
  frontText: string;
  backText: string;
  ingredientMedianHeightPx?: number;
  mrpHeightPx?: number;
  netQtyHeightPx?: number;
  uploadedAt: string;
  mode: 'ALL_APPROVED' | 'WAITING_STEP_1' | 'WAITING_STEP_3' | 'REJECTED_STEP_2' | 'A02_HISTORY';
}

const STANDARD_BACK_FOOTER = `Manufactured by: Sunline Cosmetics Pvt. Ltd., Plot 14, MIDC Phase 2, Taloja, Raigad 410208, Maharashtra
Mfg. Lic. No.: MH/COS/2024/1187
Marketed by: Pilgrim (mock), 5th Floor, Sample Business Park, Andheri East, Mumbai 400069
Customer care: care@example.com | 1800-000-0000 (Mon-Sat, 10am-6pm)`;

const STANDARD_DIR_CAUTION_TOP = `DIRECTIONS
Apply 2-3 drops on clean skin or scalp. Use daily. For external use only.`;

const STANDARD_CAUTION = `CAUTION
Do a patch test before use. Avoid contact with eyes. Keep out of reach of children. Store in a cool, dry place.`;

function makeStdBox(qty: string, mrp: string, includeTax = true, includeExpiry = true): string {
  const lines = [
    qty ? `Net Qty: ${qty}` : '',
    `MRP Rs ${mrp}${includeTax ? ' (Inclusive of all taxes)' : ''}`,
    `Batch No.: PGB2611A`,
    `Mfg. Date: 11/2026`,
    includeExpiry ? `Use before: 10/2028` : '',
  ].filter(Boolean);
  return lines.join('\n');
}

const SEED_SPECS: SeedArtworkSpec[] = [
  {
    code: 'A01',
    productCode: 'P1',
    fileName: 'A01_Red_Vine_Face_Serum.png',
    frontText: `PILGRIM\nRed Vine Face Serum\nwith Resveratrol & Niacinamide\n• Boosts radiance\n• Lightweight, non-sticky\n• Suitable for all skin types\n30 ml`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Glycerin, Niacinamide, Vitis Vinifera (Red Vine) Extract, Resveratrol, Sodium Hyaluronate, Phenoxyethanol, Ethylhexylglycerin.\n${STANDARD_CAUTION}\n${makeStdBox('30 ml', '649.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-10T09:15:00.000Z',
    mode: 'ALL_APPROVED',
  },
  {
    code: 'A02',
    productCode: 'P2',
    fileName: 'A02_Rosemary_Hair_Growth_Oil.png',
    frontText: `PILGRIM\nRosemary Hair Growth Oil\nwith Biotin & Castor Oil\n• Nourishes the scalp\n• Reduces hair breakage\n• Non-greasy formula\n200 ml`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nRicinus Communis (Castor) Seed Oil, Rosmarinus Officinalis (Rosemary) Leaf Oil, Cocos Nucifera Oil, Biotin, Tocopherol.\n${STANDARD_CAUTION}\n${makeStdBox('200 ml', '499.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-11T10:00:00.000Z',
    mode: 'A02_HISTORY',
  },
  {
    code: 'A03',
    productCode: 'P3',
    fileName: 'A03_10pct_Niacinamide_Face_Serum.png',
    frontText: `PILGRIM\n10% Niacinamide Face Serum\nwith Zinc\n• Helps reduce the look of pores\n• Controls excess oil\n• Fragrance free`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Niacinamide, Zinc PCA, Glycerin, Pentylene Glycol, Xanthan Gum, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('', '549.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    uploadedAt: '2026-12-12T11:20:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A04',
    productCode: 'P7',
    fileName: 'A04_Rosemary_Anti_Hair_Fall_Shampoo.png',
    frontText: `PILGRIM\nRosemary Anti Hair Fall Shampoo\nwith Biotin\n• Strengthens hair\n• Reduces hair fall due to breakage\n• Sulphate-mild formula\n• Cures hair fall in 2 weeks\n• 100% guaranteed results\n200 ml`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Sodium Laureth Sulfate, Cocamidopropyl Betaine, Rosmarinus Officinalis Leaf Extract, Biotin, Panthenol, Sodium Chloride, Sodium Benzoate.\n${STANDARD_CAUTION}\n${makeStdBox('200 ml', '399.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-13T08:45:00.000Z',
    mode: 'REJECTED_STEP_2',
  },
  {
    code: 'A05',
    productCode: 'P8',
    fileName: 'A05_Vitamin_C_Day_Cream.png',
    frontText: `PILGRIM\nVitamin C Day Cream\nwith Kakadu Plum\n• Brightens dull skin\n• Even-looking tone\n• For daily use\n50 g`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Glycerin, Terminalia Ferdinandiana Fruit Extract, Cetearyl Alcohol, Tocopherol, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('50 g', '499.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-13T14:10:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A06',
    productCode: 'P4',
    fileName: 'A06_Matte_Sunscreen_SPF_50.png',
    frontText: `PILGRIM\nMatte Sunscreen SPF 50\nPA++++, broad spectrum\n• SPF 50 PA++++\n• No white cast\n• Matte finish\n50 g`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Ethylhexyl Methoxycinnamate, Zinc Oxide, Titanium Dioxide, Glycerin, Silica, Niacinamide, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('50 g', '499.00', true, false)}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-14T09:30:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A07',
    productCode: 'P3',
    fileName: 'A07_10pct_Niacinamide_Face_Serum.png',
    frontText: `PILGRIM\n10% Niacinamde Face Serum\nwith Zinc\n• Helps reduce the look of pores\n• Controls excess oil\n• Fragrance free\n30 ml`,
    backText: `DIRECTONS\nApply 2-3 drops on clean skin or scalp. Use daily. For external use only.\nINGREDIENTS\nAqua, Niacinamde, Zinc PCA, Glycerin, Pentylene Glycol, Xanthan Gum, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('30 ml', '549.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-14T15:00:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A08',
    productCode: 'P6',
    fileName: 'A08_Hyaluronic_Moisturiser.png',
    frontText: `PILGRIM\nHyaluronic Moisturiser\n72-hour hydration\n• Long-lasting hydration\n• Lightweight gel-cream\n• Dermatologically tested\n50 g`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Glycerin, Sodium Hyaluronate, Squalane, Cetearyl Alcohol, Ceramide NP, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('50 g', '449.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-15T10:15:00.000Z',
    mode: 'WAITING_STEP_3',
  },
  {
    code: 'A09',
    productCode: 'P2',
    fileName: 'A09_Rosemary_Hair_Growth_Oil.png',
    frontText: `PILGRIM\nRosemary Hair Growth Oil\nwith Biotin & Castor Oil\n• Nourishes the scalp\n• Reduces hair breakage\n• Non-greasy formula\n200 g`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nRicinus Communis (Castor) Seed Oil, Rosmarinus Officinalis (Rosemary) Leaf Oil, Cocos Nucifera Oil, Biotin, Tocopherol.\n${STANDARD_CAUTION}\n${makeStdBox('200 g', '449.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-15T16:40:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A10',
    productCode: 'P5',
    fileName: 'A10_Korean_Rice_Face_Wash.png',
    frontText: `PILGRIM\nKorean Rice Face Wash\nwith Rice Water\n• Gentle daily cleanser\n• Soap free\n• Leaves skin soft\n100 ml`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Sodium Cocoyl Glycinate, Oryza Sativa (Rice) Extract, Glycerin, Cocamidopropyl Betaine, Sodium Benzoate.\n${STANDARD_CAUTION}\n${makeStdBox('100 ml', '349.00')}\nMarketed by: Pilgrim (mock), 5th Floor, Sample Business Park, Andheri East, Mumbai 400069`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-16T09:05:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A11',
    productCode: 'P1',
    fileName: 'A11_Red_Vine_Face_Serum.png',
    frontText: `PILGRIM\nRed Vine Face Serum\nwith Resveratrol & Niacinamide\n• Boosts radiance\n• Lightweight, non-sticky\n• Suitable for all skin types\n30 ml`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Glycerin, Niacinamide, Vitis Vinifera (Red Vine) Extract, Resveratrol, Sodium Hyaluronate, Phenoxyethanol, Ethylhexylglycerin.\n${STANDARD_CAUTION}\n${makeStdBox('30 ml', '649.00', false)}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 6,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-16T13:20:00.000Z',
    mode: 'WAITING_STEP_1',
  },
  {
    code: 'A12',
    productCode: 'P8',
    fileName: 'A12_Vitamin_C_Day_Cream.png',
    frontText: `PILGRIM\nVitamin C Day Cream\nwith Kakadu Plum\n• Brightens dull skin\n• Even-looking tone\n• For daily use\n50 g`,
    backText: `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nAqua, Glycerin, Ascorbyl Glucoside, Terminalia Ferdinandiana Fruit Extract, Cetearyl Alcohol, Tocopherol, Phenoxyethanol.\n${STANDARD_CAUTION}\n${makeStdBox('50 g', '499.00')}\n${STANDARD_BACK_FOOTER}`,
    ingredientMedianHeightPx: 14,
    mrpHeightPx: 16,
    netQtyHeightPx: 14,
    uploadedAt: '2026-12-17T11:00:00.000Z',
    mode: 'WAITING_STEP_1',
  },
];

const A02_V2_FRONT = `PILGRIM\nRosemary Hair Growth Oil\nwith Biotin & Castor Oil\n• Nourishes the scalp\n• Reduces hair breakage\n• Non-greasy formula\n200 ml`;
const A02_V2_BACK = `${STANDARD_DIR_CAUTION_TOP}\nINGREDIENTS\nRicinus Communis (Castor) Seed Oil, Rosmarinus Officinalis (Rosemary) Leaf Oil, Cocos Nucifera Oil, Biotin, Tocopherol.\n${STANDARD_CAUTION}\n${makeStdBox('200 ml', '449.00')}\n${STANDARD_BACK_FOOTER}`;

function personaByRole(role: string): UserPersona {
  return USER_PERSONAS.find((p) => p.role === role) ?? USER_PERSONAS[0];
}

function addMinutes(iso: string, mins: number): string {
  return new Date(new Date(iso).getTime() + mins * 60_000).toISOString();
}

export async function createSeedState(): Promise<{
  artworks: ArtworkRecord[];
  auditLog: AuditEvent[];
}> {
  const artworks: ArtworkRecord[] = [];
  const auditInputs: NewAuditEventInput[] = [];
  const uploader = USER_PERSONAS[0];

  for (const spec of SEED_SPECS) {
    const product = PRODUCT_MASTER.find((p) => p.productCode === spec.productCode)!;
    const rawText = `${spec.frontText}\n${spec.backText}`;
    const findings = runRuleEngine({
      fullText: rawText,
      frontText: spec.frontText,
      backText: spec.backText,
      product,
      ingredientMedianHeightPx: spec.ingredientMedianHeightPx,
      mrpHeightPx: spec.mrpHeightPx,
      netQtyHeightPx: spec.netQtyHeightPx,
    });

    const v1Id = `${spec.code}-v1`;
    const steps = APPROVAL_STEPS.map((s) => ({
      order: s.order,
      role: s.role,
      roleLabel: s.roleLabel,
      status: (s.order === 1 ? 'WAITING' : 'PENDING') as 'WAITING' | 'PENDING' | 'APPROVED' | 'REJECTED',
      actorId: undefined as string | undefined,
      actorName: undefined as string | undefined,
      decidedAt: undefined as string | undefined,
      comment: undefined as string | undefined,
      waitMs: undefined as number | undefined,
    }));

    auditInputs.push({
      artworkId: spec.code,
      versionId: v1Id,
      versionLabel: 'v1',
      action: 'UPLOADED',
      actorId: uploader.id,
      actorName: uploader.name,
      actorRole: uploader.role,
      summary: `${spec.code} v1 (${spec.fileName}) uploaded by ${uploader.name}`,
      timestamp: spec.uploadedAt,
    });

    auditInputs.push({
      artworkId: spec.code,
      versionId: v1Id,
      versionLabel: 'v1',
      action: 'CHECK_COMPLETED',
      actorId: 'system',
      actorName: 'PackProof Checker',
      actorRole: 'SYSTEM',
      summary: `Automated check completed: ${
        findings.length === 0
          ? '0 issues found — awaiting 5 human approvals'
          : `${findings.length} issue${findings.length === 1 ? '' : 's'} flagged (${findings.map((f) => f.errorType).join(', ')})`
      }`,
      timestamp: addMinutes(spec.uploadedAt, 1),
    });

    if (spec.mode === 'ALL_APPROVED') {
      const delays = [45, 95, 130, 80, 60];
      let cursor = spec.uploadedAt;
      for (let i = 0; i < 5; i++) {
        cursor = addMinutes(cursor, delays[i]);
        const actor = personaByRole(steps[i].role);
        steps[i].status = 'APPROVED';
        steps[i].actorId = actor.id;
        steps[i].actorName = actor.name;
        steps[i].decidedAt = cursor;
        steps[i].waitMs = delays[i] * 60_000;
        steps[i].comment =
          i === 4 ? 'Print-ready dieline & contrast verified.' : 'Checked and approved.';
        auditInputs.push({
          artworkId: spec.code,
          versionId: v1Id,
          versionLabel: 'v1',
          action: 'APPROVED',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          stepOrder: i + 1,
          comment: steps[i].comment,
          summary: `Step ${i + 1} (${steps[i].roleLabel}) approved by ${actor.name}`,
          timestamp: cursor,
        });
      }
      auditInputs.push({
        artworkId: spec.code,
        versionId: v1Id,
        versionLabel: 'v1',
        action: 'MARKED_READY_TO_PRINT',
        actorId: 'system',
        actorName: 'PackProof Workflow',
        actorRole: 'SYSTEM',
        summary: `All 5 human approvals complete — v1 marked READY TO PRINT`,
        timestamp: addMinutes(cursor, 0.1),
      });

      artworks.push({
        artworkId: spec.code,
        displayCode: spec.code,
        productCode: product.productCode,
        productName: product.productName,
        versions: [
          {
            versionId: v1Id,
            versionNumber: 1,
            label: 'v1',
            fileName: spec.fileName,
            imageUrl: `./data/artworks/${spec.fileName}`,
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: spec.uploadedAt,
            status: 'READY_TO_PRINT',
            findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(spec.uploadedAt, 1),
              rawText,
              frontText: spec.frontText,
              backText: spec.backText,
              durationMs: 1420,
              meanConfidence: 97.4,
              lines: [],
              ingredientMedianHeightPx: spec.ingredientMedianHeightPx,
              mrpHeightPx: spec.mrpHeightPx,
              netQtyHeightPx: spec.netQtyHeightPx,
            },
            approvalSteps: steps,
            readyToPrintAt: cursor,
          },
        ],
      });
    } else if (spec.mode === 'WAITING_STEP_3') {
      const delays = [35, 70];
      let cursor = spec.uploadedAt;
      for (let i = 0; i < 2; i++) {
        cursor = addMinutes(cursor, delays[i]);
        const actor = personaByRole(steps[i].role);
        steps[i].status = 'APPROVED';
        steps[i].actorId = actor.id;
        steps[i].actorName = actor.name;
        steps[i].decidedAt = cursor;
        steps[i].waitMs = delays[i] * 60_000;
        steps[i].comment = 'Looks clean and on-brand.';
        auditInputs.push({
          artworkId: spec.code,
          versionId: v1Id,
          versionLabel: 'v1',
          action: 'APPROVED',
          actorId: actor.id,
          actorName: actor.name,
          actorRole: actor.role,
          stepOrder: i + 1,
          comment: steps[i].comment,
          summary: `Step ${i + 1} (${steps[i].roleLabel}) approved by ${actor.name}`,
          timestamp: cursor,
        });
      }
      steps[2].status = 'WAITING';

      artworks.push({
        artworkId: spec.code,
        displayCode: spec.code,
        productCode: product.productCode,
        productName: product.productName,
        versions: [
          {
            versionId: v1Id,
            versionNumber: 1,
            label: 'v1',
            fileName: spec.fileName,
            imageUrl: `./data/artworks/${spec.fileName}`,
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: spec.uploadedAt,
            status: 'IN_REVIEW',
            findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(spec.uploadedAt, 1),
              rawText,
              frontText: spec.frontText,
              backText: spec.backText,
              durationMs: 1380,
              meanConfidence: 96.9,
              lines: [],
              ingredientMedianHeightPx: spec.ingredientMedianHeightPx,
              mrpHeightPx: spec.mrpHeightPx,
              netQtyHeightPx: spec.netQtyHeightPx,
            },
            approvalSteps: steps,
            currentWaitingRole: 'REGULATORY',
          },
        ],
      });
    } else if (spec.mode === 'REJECTED_STEP_2') {
      const leadTime = addMinutes(spec.uploadedAt, 25);
      const leadActor = personaByRole('DESIGN_LEAD');
      steps[0].status = 'APPROVED';
      steps[0].actorId = leadActor.id;
      steps[0].actorName = leadActor.name;
      steps[0].decidedAt = leadTime;
      steps[0].waitMs = 25 * 60_000;
      steps[0].comment = 'Layout & typography look solid; flagging claims to Brand.';

      const brandTime = addMinutes(leadTime, 40);
      const brandActor = personaByRole('BRAND_MANAGER');
      steps[1].status = 'REJECTED';
      steps[1].actorId = brandActor.id;
      steps[1].actorName = brandActor.name;
      steps[1].decidedAt = brandTime;
      steps[1].waitMs = 40 * 60_000;
      steps[1].comment =
        'Remove "Cures hair fall in 2 weeks" and "100% guaranteed results" — violates Rules 3.2 and 3.3.';

      auditInputs.push({
        artworkId: spec.code,
        versionId: v1Id,
        versionLabel: 'v1',
        action: 'APPROVED',
        actorId: leadActor.id,
        actorName: leadActor.name,
        actorRole: leadActor.role,
        stepOrder: 1,
        comment: steps[0].comment,
        summary: `Step 1 (Design Lead) approved by ${leadActor.name}`,
        timestamp: leadTime,
      });
      auditInputs.push({
        artworkId: spec.code,
        versionId: v1Id,
        versionLabel: 'v1',
        action: 'REJECTED',
        actorId: brandActor.id,
        actorName: brandActor.name,
        actorRole: brandActor.role,
        stepOrder: 2,
        comment: steps[1].comment,
        summary: `Step 2 (Brand Manager) rejected by ${brandActor.name} — returned to Design`,
        timestamp: brandTime,
      });

      artworks.push({
        artworkId: spec.code,
        displayCode: spec.code,
        productCode: product.productCode,
        productName: product.productName,
        versions: [
          {
            versionId: v1Id,
            versionNumber: 1,
            label: 'v1',
            fileName: spec.fileName,
            imageUrl: `./data/artworks/${spec.fileName}`,
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: spec.uploadedAt,
            status: 'REJECTED_TO_DESIGN',
            findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(spec.uploadedAt, 1),
              rawText,
              frontText: spec.frontText,
              backText: spec.backText,
              durationMs: 1490,
              meanConfidence: 96.5,
              lines: [],
              ingredientMedianHeightPx: spec.ingredientMedianHeightPx,
              mrpHeightPx: spec.mrpHeightPx,
              netQtyHeightPx: spec.netQtyHeightPx,
            },
            approvalSteps: steps,
            currentWaitingRole: 'DESIGNER',
          },
        ],
      });
    } else if (spec.mode === 'A02_HISTORY') {
      // A02 v1 rejected by Regulatory for MRP Rs 499 vs Rs 449, then A02_v2 uploaded and waiting on Regulatory
      const t1 = addMinutes(spec.uploadedAt, 30);
      const t2 = addMinutes(t1, 55);
      const t3 = addMinutes(t2, 90);
      const lead = personaByRole('DESIGN_LEAD');
      const brand = personaByRole('BRAND_MANAGER');
      const reg = personaByRole('REGULATORY');

      steps[0] = { ...steps[0], status: 'APPROVED', actorId: lead.id, actorName: lead.name, decidedAt: t1, waitMs: 30 * 60_000, comment: 'Approved layout.' };
      steps[1] = { ...steps[1], status: 'APPROVED', actorId: brand.id, actorName: brand.name, decidedAt: t2, waitMs: 55 * 60_000, comment: 'Brand claims look good.' };
      steps[2] = {
        ...steps[2],
        status: 'REJECTED',
        actorId: reg.id,
        actorName: reg.name,
        decidedAt: t3,
        waitMs: 90 * 60_000,
        comment: 'MRP shows Rs 499.00, but product master P2 requires Rs 449.00 (Rule 1.3). Please revise and re-upload.',
      };

      auditInputs.push(
        { artworkId: spec.code, versionId: v1Id, versionLabel: 'v1', action: 'APPROVED', actorId: lead.id, actorName: lead.name, actorRole: lead.role, stepOrder: 1, comment: 'Approved layout.', summary: `Step 1 (Design Lead) approved by ${lead.name}`, timestamp: t1 },
        { artworkId: spec.code, versionId: v1Id, versionLabel: 'v1', action: 'APPROVED', actorId: brand.id, actorName: brand.name, actorRole: brand.role, stepOrder: 2, comment: 'Brand claims look good.', summary: `Step 2 (Brand Manager) approved by ${brand.name}`, timestamp: t2 },
        { artworkId: spec.code, versionId: v1Id, versionLabel: 'v1', action: 'REJECTED', actorId: reg.id, actorName: reg.name, actorRole: reg.role, stepOrder: 3, comment: steps[2].comment, summary: `Step 3 (Regulatory) rejected by ${reg.name} — returned to Design`, timestamp: t3 }
      );

      // v2 uploaded!
      const v2Upload = addMinutes(t3, 180);
      const v2Raw = `${A02_V2_FRONT}\n${A02_V2_BACK}`;
      const v2Findings = runRuleEngine({
        fullText: v2Raw,
        frontText: A02_V2_FRONT,
        backText: A02_V2_BACK,
        product,
        ingredientMedianHeightPx: 14,
        mrpHeightPx: 16,
        netQtyHeightPx: 14,
      });

      const v2Id = `${spec.code}-v2`;
      const v2Steps = APPROVAL_STEPS.map((s) => ({
        order: s.order,
        role: s.role,
        roleLabel: s.roleLabel,
        status: (s.order === 1 ? 'WAITING' : 'PENDING') as 'WAITING' | 'PENDING' | 'APPROVED' | 'REJECTED',
        actorId: undefined as string | undefined,
        actorName: undefined as string | undefined,
        decidedAt: undefined as string | undefined,
        comment: undefined as string | undefined,
        waitMs: undefined as number | undefined,
      }));
      const v2t1 = addMinutes(v2Upload, 25);
      v2Steps[0] = { ...v2Steps[0], status: 'APPROVED', actorId: lead.id, actorName: lead.name, decidedAt: v2t1, waitMs: 25 * 60_000, comment: 'MRP updated cleanly to Rs 449.00.' };
      v2Steps[1].status = 'WAITING';

      auditInputs.push(
        { artworkId: spec.code, versionId: v2Id, versionLabel: 'v2', action: 'UPLOADED', actorId: uploader.id, actorName: uploader.name, actorRole: uploader.role, comment: 'Fixed MRP from Rs 499.00 to Rs 449.00 as flagged by Regulatory.', summary: `A02 v2 (A02_v2_Rosemary_Hair_Growth_Oil.png) uploaded by ${uploader.name} — restarted at Step 1`, timestamp: v2Upload },
        { artworkId: spec.code, versionId: v2Id, versionLabel: 'v2', action: 'CHECK_COMPLETED', actorId: 'system', actorName: 'PackProof Checker', actorRole: 'SYSTEM', summary: `Automated check completed on v2: 0 issues found — awaiting human sign-offs`, timestamp: addMinutes(v2Upload, 1) },
        { artworkId: spec.code, versionId: v2Id, versionLabel: 'v2', action: 'APPROVED', actorId: lead.id, actorName: lead.name, actorRole: lead.role, stepOrder: 1, comment: v2Steps[0].comment, summary: `Step 1 (Design Lead) approved on v2 by ${lead.name}`, timestamp: v2t1 }
      );

      artworks.push({
        artworkId: spec.code,
        displayCode: spec.code,
        productCode: product.productCode,
        productName: product.productName,
        versions: [
          {
            versionId: v1Id,
            versionNumber: 1,
            label: 'v1',
            fileName: spec.fileName,
            imageUrl: `./data/artworks/${spec.fileName}`,
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: spec.uploadedAt,
            status: 'REJECTED_TO_DESIGN',
            findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(spec.uploadedAt, 1),
              rawText,
              frontText: spec.frontText,
              backText: spec.backText,
              durationMs: 1410,
              meanConfidence: 97.1,
              lines: [],
              ingredientMedianHeightPx: 14,
              mrpHeightPx: 16,
              netQtyHeightPx: 14,
            },
            approvalSteps: steps,
            currentWaitingRole: 'DESIGNER',
          },
          {
            versionId: v2Id,
            versionNumber: 2,
            label: 'v2',
            fileName: 'A02_v2_Rosemary_Hair_Growth_Oil.png',
            imageUrl: './data/artworks/A02_v2_Rosemary_Hair_Growth_Oil.png',
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: v2Upload,
            uploadNote: 'Fixed MRP from Rs 499.00 to Rs 449.00 as flagged by Regulatory.',
            status: 'IN_REVIEW',
            findings: v2Findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(v2Upload, 1),
              rawText: v2Raw,
              frontText: A02_V2_FRONT,
              backText: A02_V2_BACK,
              durationMs: 1390,
              meanConfidence: 97.3,
              lines: [],
              ingredientMedianHeightPx: 14,
              mrpHeightPx: 16,
              netQtyHeightPx: 14,
            },
            approvalSteps: v2Steps,
            currentWaitingRole: 'BRAND_MANAGER',
          },
        ],
      });
    } else {
      artworks.push({
        artworkId: spec.code,
        displayCode: spec.code,
        productCode: product.productCode,
        productName: product.productName,
        versions: [
          {
            versionId: v1Id,
            versionNumber: 1,
            label: 'v1',
            fileName: spec.fileName,
            imageUrl: `./data/artworks/${spec.fileName}`,
            uploadedBy: uploader.id,
            uploadedByName: uploader.name,
            uploadedAt: spec.uploadedAt,
            status: 'IN_REVIEW',
            findings,
            ocrSummary: {
              engine: 'verified-ocr-cache',
              scannedAt: addMinutes(spec.uploadedAt, 1),
              rawText,
              frontText: spec.frontText,
              backText: spec.backText,
              durationMs: 1400,
              meanConfidence: 96.8,
              lines: [],
              ingredientMedianHeightPx: spec.ingredientMedianHeightPx,
              mrpHeightPx: spec.mrpHeightPx,
              netQtyHeightPx: spec.netQtyHeightPx,
            },
            approvalSteps: steps,
            currentWaitingRole: 'DESIGN_LEAD',
          },
        ],
      });
    }
  }

  // Sort audit inputs chronologically so hash chain represents true history order
  auditInputs.sort((a, b) => (a.timestamp ?? '').localeCompare(b.timestamp ?? ''));
  const auditLog = await buildAuditChain(auditInputs);

  return { artworks, auditLog };
}
