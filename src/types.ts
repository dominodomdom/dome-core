export type TemplateId =
  | "SCRIPT_DEPLOY"
  | "GOOGLE_COLAB"
  | "GCP_CONSOLE"
  | "OFFICIAL_FILING"
  | "SCHEDULE_EXCUSE"
  | "LEGAL_ANALYSIS"
  | "EMAIL_OUT"
  | "CALENDAR_EVENT"
  | "TASK_ITEM"
  | "SHEET_ROW"
  | "CUSTOM_TARGET";

export type TemplateSelection = "AUTO" | TemplateId;

export type TargetKind =
  | "APPS_SCRIPT"
  | "COLAB"
  | "GCP"
  | "EMAIL"
  | "CALENDAR"
  | "TASK"
  | "SHEET"
  | "OTHER";

export type CustomOutputType =
  | "script"
  | "config"
  | "document"
  | "email"
  | "calendar"
  | "task"
  | "sheet";

export type ActionType =
  | "DEPLOY_SCRIPT"
  | "DEPLOY_COLAB"
  | "DEPLOY_GCP_SCRIPT"
  | "DEPLOY_CONFIG"
  | "SAVE_DOCUMENT"
  | "OFFICIAL_FILING"
  | "SCHEDULE_EXCUSE"
  | "LEGAL_ANALYSIS"
  | "SEND_EMAIL"
  | "CREATE_CALENDAR_EVENT"
  | "CREATE_TASK"
  | "APPEND_SHEET_ROW";

export type AppTab = "prepare" | "queue" | "deployed" | "settings";

export interface TemplateDefinition {
  id: TemplateId;
  label: string;
  shortLabel: string;
  actionType: ActionType;
  targetKind: TargetKind;
  defaultExtension: string;
  description: string;
  targetPlaceholder: string;
  sampleTarget: string;
  samplePrompt: string;
  isStructuredCodeOrJson: boolean;
}

export interface PreflightCheckItem {
  label: string;
  ok: boolean;
  hint?: string;
}

export interface PreflightResult {
  checks: PreflightCheckItem[];
  missingFields: string[];
  passedCount: number;
  totalCount: number;
}

export interface ColabCell {
  cell_type: "markdown" | "code";
  source: string[];
  metadata?: Record<string, unknown>;
  execution_count?: number | null;
  outputs?: unknown[];
}

export interface ColabNotebook {
  nbformat: number;
  nbformat_minor: number;
  metadata: Record<string, unknown>;
  cells: ColabCell[];
}

export interface UserProfile {
  name: string;
  ds: string;
  address: string;
  contact: string;
  rules: string;
}

export interface ActionMeta {
  title?: string;
  templateId?: TemplateId;
  customOutputType?: CustomOutputType;
  subject?: string;
  eventTitle?: string;
  startIso?: string;
  endIso?: string;
  description?: string;
  dueRfc3339?: string;
  taskListId?: string;
  spreadsheetId?: string;
  rowValues?: Array<string | number | boolean | null>;
  profile?: UserProfile;
  [key: string]: unknown;
}

export interface QueueItem {
  id: string;
  createdAt: string;
  templateId: TemplateId;
  templateLabel: string;
  actionType: ActionType;
  targetKind: TargetKind;
  fileExtension: string;
  customOutputType?: CustomOutputType;
  title: string;
  target: string;
  summary: string;
  sourceMode: "gemini" | "local";
  verifiedFacts: string[];
  legalOrProcessNotes: string[];
  missingFields: string[];
  preflightChecks: PreflightCheckItem[];
  preflight?: PreflightResult;
  meta?: ActionMeta;
  payload: string;
  status: "PENDING";
}

export interface WebhookLink {
  label: string;
  url: string;
}

export interface WebhookDispatchOutcome {
  ok: boolean;
  status: number;
  durationMs: number;
  transport: "server-proxy" | "direct-browser" | "local-only";
  data: Record<string, unknown> | null;
  rawText: string;
  error: string | null;
  links: WebhookLink[];
}

export interface DeployedItem {
  id: string;
  createdAt: string;
  deployedAt: string;
  templateId: TemplateId;
  templateLabel: string;
  actionType: ActionType;
  targetKind: TargetKind;
  fileExtension: string;
  customOutputType?: CustomOutputType;
  title: string;
  target: string;
  summary: string;
  sourceMode: "gemini" | "local";
  verifiedFacts: string[];
  legalOrProcessNotes: string[];
  payload: string;
  previousPayload: string | null;
  status: "DEPLOYED" | "DEPLOYED_LOCAL_ONLY" | "WEBHOOK_ERROR";
  webhookOutcome: WebhookDispatchOutcome | null;
  webhookResult?: Record<string, unknown> | null;
  webhookError?: string | null;
}

export interface InboxAlertItem {
  id: string;
  receivedAt: string;
  source: string;
  title: string;
  summary: string;
  suggestedTemplateId?: TemplateId;
  suggestedTarget?: string;
  suggestedPrompt?: string;
  handled?: boolean;
}

export interface LogEntry {
  id: string;
  time: string;
  level: "info" | "success" | "warn" | "error";
  text: string;
}

export interface DomeCoreState {
  webhookUrl: string;
  webhookToken: string;
  serverProxyUrl?: string;
  preferAiMode: boolean;
  useServerProxy: boolean;
  profile: UserProfile;
  queue: QueueItem[];
  deployed: DeployedItem[];
  inboxAlerts?: InboxAlertItem[];
  logs: LogEntry[];
}
