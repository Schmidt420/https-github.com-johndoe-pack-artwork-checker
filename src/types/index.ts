export type RoleId =
  | 'DESIGNER'
  | 'DESIGN_LEAD'
  | 'BRAND_MANAGER'
  | 'REGULATORY'
  | 'QUALITY'
  | 'PRINT_VENDOR';

export interface UserPersona {
  id: string;
  name: string;
  email: string;
  role: RoleId;
  roleLabel: string;
  initials: string;
  color: string;
}

export interface ProductMaster {
  productCode: string;
  productName: string;
  variant: string;
  netQuantity: string;
  mrpInr: number;
  ingredientsInOrder: string[];
  approvedClaims: string[];
  isLiquid: boolean;
}

export interface RuleDefinition {
  id: string;
  category: 'MANDATORY' | 'LEGIBILITY' | 'CLAIMS' | 'WORKFLOW';
  title: string;
  description: string;
}

export type FindingSeverity = 'CRITICAL' | 'MAJOR' | 'MINOR';

export type PanelLocation = 'FRONT' | 'BACK' | 'BOTH' | 'UNKNOWN';

export interface BBox {
  /** Normalized 0..100 percentages relative to full image */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface RuleFinding {
  id: string;
  ruleId: string;
  ruleTitle: string;
  errorType: string;
  severity: FindingSeverity;
  panel: PanelLocation;
  detail: string;
  expected?: string;
  found?: string;
  bbox?: BBox;
  source: 'DETERMINISTIC_RULE' | 'OCR_GEOMETRY' | 'FUZZY_SPELLING' | 'AI_CLAIM_REVIEW';
}

export type ApprovalStepOrder = 1 | 2 | 3 | 4 | 5;

export interface ApprovalStepRecord {
  order: ApprovalStepOrder;
  role: Exclude<RoleId, 'DESIGNER'>;
  roleLabel: string;
  status: 'PENDING' | 'WAITING' | 'APPROVED' | 'REJECTED';
  actorId?: string;
  actorName?: string;
  decidedAt?: string;
  comment?: string;
  waitMs?: number;
}

export type VersionStatus =
  | 'IN_REVIEW'
  | 'REJECTED_TO_DESIGN'
  | 'READY_TO_PRINT'
  | 'SUPERSEDED';

export interface OcrLineData {
  text: string;
  confidence: number;
  panel: 'FRONT' | 'BACK';
  bbox: BBox;
  pixelHeight: number;
}

export interface OcrSummary {
  engine: 'tesseract.js' | 'verified-ocr-cache';
  scannedAt: string;
  rawText: string;
  frontText: string;
  backText: string;
  durationMs: number;
  meanConfidence: number;
  lines: OcrLineData[];
  ingredientMedianHeightPx?: number;
  mrpHeightPx?: number;
  netQtyHeightPx?: number;
}

export interface ArtworkVersion {
  versionId: string;
  versionNumber: number;
  label: string;
  fileName: string;
  imageUrl: string;
  uploadedBy: string;
  uploadedByName: string;
  uploadedAt: string;
  status: VersionStatus;
  findings: RuleFinding[];
  ocrSummary?: OcrSummary;
  approvalSteps: ApprovalStepRecord[];
  uploadNote?: string;
  currentWaitingRole?: Exclude<RoleId, 'DESIGNER'> | 'DESIGNER';
  readyToPrintAt?: string;
  supersededByVersionId?: string;
}

export interface ArtworkRecord {
  artworkId: string;
  displayCode: string;
  productCode: string;
  productName: string;
  versions: ArtworkVersion[];
}

export type AuditAction =
  | 'UPLOADED'
  | 'CHECK_COMPLETED'
  | 'APPROVED'
  | 'REJECTED'
  | 'MARKED_READY_TO_PRINT'
  | 'SUPERSEDED'
  | 'AI_REVIEW_RUN';

export interface AuditEvent {
  index: number;
  id: string;
  timestamp: string;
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
  prevHash: string;
  hash: string;
}

export interface IntegrityCheckResult {
  valid: boolean;
  totalEvents: number;
  checkedAt: string;
  brokenAtIndex?: number;
  reason?: string;
}

export interface CheckerSettings {
  aiProvider: 'NONE' | 'GEMINI';
  aiApiKey: string;
  aiModel: string;
}
