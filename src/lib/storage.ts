import type {
  ActionMeta,
  ActionType,
  CustomOutputType,
  DeployedItem,
  DomeCoreState,
  InboxAlertItem,
  LogEntry,
  PreflightCheckItem,
  PreflightResult,
  QueueItem,
  TargetKind,
  TemplateId,
  WebhookLink,
} from "../types";
import { DEFAULT_WEBHOOK_URL, TEMPLATE_CATALOG } from "./templates";

export const STORAGE_KEY = "DOME_CORE_STATE_V2";
const LEGACY_STORAGE_KEYS = ["DOME_CORE_STATE_V1", "DOME_CORE_STATE"];

const VALID_ACTION_TYPES = new Set<ActionType>([
  "DEPLOY_SCRIPT",
  "DEPLOY_COLAB",
  "DEPLOY_GCP_SCRIPT",
  "DEPLOY_CONFIG",
  "SAVE_DOCUMENT",
  "OFFICIAL_FILING",
  "SCHEDULE_EXCUSE",
  "LEGAL_ANALYSIS",
  "SEND_EMAIL",
  "CREATE_CALENDAR_EVENT",
  "CREATE_TASK",
  "APPEND_SHEET_ROW",
]);

const VALID_TARGET_KINDS = new Set<TargetKind>([
  "APPS_SCRIPT",
  "COLAB",
  "GCP",
  "EMAIL",
  "CALENDAR",
  "TASK",
  "SHEET",
  "OTHER",
]);

const VALID_CUSTOM_OUTPUT_TYPES = new Set<CustomOutputType>([
  "script",
  "config",
  "document",
  "email",
  "calendar",
  "task",
  "sheet",
]);

export function formatNowCs(): string {
  return new Date().toLocaleString("cs-CZ");
}

export function createDefaultState(): DomeCoreState {
  return {
    webhookUrl: DEFAULT_WEBHOOK_URL,
    webhookToken: "",
    serverProxyUrl: "/api/webhook/dispatch",
    preferAiMode: true,
    useServerProxy: true,
    profile: {
      name: "Dominik Horvát",
      ds: "c8pe8xd",
      address: "Na strži 1709/42, Krč, 140 00 Praha 4",
      contact: "792 467 264 | dominodomdom23@gmail.com",
      rules:
        "Oddělovat ověřená fakta od právních úvah a návrhů. Nikdy nevymýšlet spisové značky, data ani částky. Před nasazením skriptu nebo odesláním vždy vyžadovat schválení a držet zálohu předchozí verze.",
    },
    queue: [],
    deployed: [],
    inboxAlerts: [],
    logs: [],
  };
}

export function sanitizeServerProxyUrl(raw: unknown): string {
  if (typeof raw !== "string") return "/api/webhook/dispatch";
  const trimmed = raw.trim();
  if (!trimmed) return "/api/webhook/dispatch";
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !/\s/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" && !parsed.username && !parsed.password) {
      return trimmed;
    }
  } catch {
    // ignore invalid proxy URL
  }
  return "/api/webhook/dispatch";
}

export function isSafeHttpUrl(rawUrl: unknown): rawUrl is string {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.username || parsed.password) return false;
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function extractWebhookLinks(data: unknown): WebhookLink[] {
  if (!data || typeof data !== "object") return [];
  const root = data as Record<string, unknown>;
  const nested =
    root.result && typeof root.result === "object"
      ? (root.result as Record<string, unknown>)
      : root;

  const candidates: Array<{ key: string; label: string }> = [
    { key: "fileUrl", label: "Otevřít nasazený soubor na Disku" },
    { key: "backupFileUrl", label: "Otevřít zálohu předchozí verze na Disku" },
    { key: "docUrl", label: "Otevřít vytvořený dokument" },
    { key: "spreadsheetUrl", label: "Otevřít tabulku" },
    { key: "url", label: "Otevřít výstupní odkaz" },
  ];

  const links: WebhookLink[] = [];
  const seen = new Set<string>();

  for (const candidate of candidates) {
    const val = nested[candidate.key] ?? root[candidate.key];
    if (isSafeHttpUrl(val) && !seen.has(val.trim())) {
      seen.add(val.trim());
      links.push({ label: candidate.label, url: val.trim() });
    }
  }
  return links;
}

function normalizeWebhookLinks(rawLinks: unknown): WebhookLink[] {
  if (!Array.isArray(rawLinks)) return [];
  const safe: WebhookLink[] = [];
  const seen = new Set<string>();
  for (const entry of rawLinks) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    if (isSafeHttpUrl(obj.url)) {
      const cleanUrl = obj.url.trim();
      if (!seen.has(cleanUrl)) {
        seen.add(cleanUrl);
        safe.push({
          label:
            typeof obj.label === "string" && obj.label.trim()
              ? obj.label.trim().slice(0, 120)
              : "Otevřít odkaz",
          url: cleanUrl,
        });
      }
    }
  }
  return safe;
}

function normalizeLogEntry(raw: unknown, idx: number): LogEntry {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    return {
      id: typeof obj.id === "string" ? obj.id : `LOG-${Date.now()}-${idx}`,
      time: typeof obj.time === "string" ? obj.time : formatNowCs(),
      level:
        obj.level === "success" ||
        obj.level === "warn" ||
        obj.level === "error" ||
        obj.level === "info"
          ? obj.level
          : "info",
      text: typeof obj.text === "string" ? obj.text : String(obj.text ?? ""),
    };
  }
  return {
    id: `LOG-${Date.now()}-${idx}`,
    time: formatNowCs(),
    level: "info",
    text: String(raw ?? ""),
  };
}

function normalizeQueueItem(raw: unknown, idx: number): QueueItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const templateId =
    typeof obj.templateId === "string" && obj.templateId in TEMPLATE_CATALOG
      ? (obj.templateId as QueueItem["templateId"])
      : "EMAIL_OUT";
  const tpl = TEMPLATE_CATALOG[templateId];

  const missingFields = Array.isArray(obj.missingFields)
    ? obj.missingFields.map(String)
    : [];

  const preflightChecks: PreflightCheckItem[] = Array.isArray(obj.preflightChecks)
    ? obj.preflightChecks
        .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
        .map((c) => ({
          label: typeof c.label === "string" ? c.label : String(c.label ?? ""),
          ok: Boolean(c.ok),
          hint: typeof c.hint === "string" ? c.hint : undefined,
        }))
    : [];

  let preflight: PreflightResult | undefined;
  if (obj.preflight && typeof obj.preflight === "object") {
    const rawPf = obj.preflight as Record<string, unknown>;
    const pfChecks = Array.isArray(rawPf.checks)
      ? rawPf.checks
          .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === "object"))
          .map((c) => ({
            label: typeof c.label === "string" ? c.label : String(c.label ?? ""),
            ok: Boolean(c.ok),
            hint: typeof c.hint === "string" ? c.hint : undefined,
          }))
      : preflightChecks;
    const pfMissing = Array.isArray(rawPf.missingFields)
      ? rawPf.missingFields.map(String)
      : missingFields;
    preflight = {
      checks: pfChecks,
      missingFields: pfMissing,
      passedCount:
        typeof rawPf.passedCount === "number"
          ? rawPf.passedCount
          : pfChecks.filter((c) => c.ok).length,
      totalCount:
        typeof rawPf.totalCount === "number" ? rawPf.totalCount : pfChecks.length,
    };
  } else if (preflightChecks.length > 0) {
    preflight = {
      checks: preflightChecks,
      missingFields,
      passedCount: preflightChecks.filter((c) => c.ok).length,
      totalCount: preflightChecks.length,
    };
  }

  const meta =
    obj.meta && typeof obj.meta === "object" && !Array.isArray(obj.meta)
      ? (obj.meta as ActionMeta)
      : undefined;

  return {
    id: typeof obj.id === "string" ? obj.id : `APR-${Date.now()}-${idx}`,
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : formatNowCs(),
    templateId,
    templateLabel:
      typeof obj.templateLabel === "string" ? obj.templateLabel : tpl.label,
    actionType:
      typeof obj.actionType === "string" &&
      VALID_ACTION_TYPES.has(obj.actionType as ActionType)
        ? (obj.actionType as ActionType)
        : tpl.actionType,
    targetKind:
      typeof obj.targetKind === "string" &&
      VALID_TARGET_KINDS.has(obj.targetKind as TargetKind)
        ? (obj.targetKind as TargetKind)
        : tpl.targetKind,
    fileExtension:
      typeof obj.fileExtension === "string" && obj.fileExtension.trim()
        ? obj.fileExtension.trim().slice(0, 16)
        : tpl.defaultExtension,
    customOutputType:
      typeof obj.customOutputType === "string" &&
      VALID_CUSTOM_OUTPUT_TYPES.has(obj.customOutputType as CustomOutputType)
        ? (obj.customOutputType as CustomOutputType)
        : undefined,
    title: typeof obj.title === "string" ? obj.title : tpl.label,
    target: typeof obj.target === "string" ? obj.target : "Neurčený cíl",
    summary: typeof obj.summary === "string" ? obj.summary : "",
    sourceMode: obj.sourceMode === "gemini" ? "gemini" : "local",
    verifiedFacts: Array.isArray(obj.verifiedFacts)
      ? obj.verifiedFacts.map(String)
      : [],
    legalOrProcessNotes: Array.isArray(obj.legalOrProcessNotes)
      ? obj.legalOrProcessNotes.map(String)
      : [],
    missingFields,
    preflightChecks,
    ...(preflight ? { preflight } : {}),
    ...(meta ? { meta } : {}),
    payload: typeof obj.payload === "string" ? obj.payload : "",
    status: "PENDING",
  };
}

function normalizeDeployedItem(raw: unknown, idx: number): DeployedItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const templateId =
    typeof obj.templateId === "string" && obj.templateId in TEMPLATE_CATALOG
      ? (obj.templateId as DeployedItem["templateId"])
      : "EMAIL_OUT";
  const tpl = TEMPLATE_CATALOG[templateId];

  const legacyLinks = extractWebhookLinks(obj.webhookResult);
  let webhookOutcome: DeployedItem["webhookOutcome"] = null;

  if (obj.webhookOutcome && typeof obj.webhookOutcome === "object") {
    const rawOut = obj.webhookOutcome as Record<string, unknown>;
    const rawData =
      rawOut.data && typeof rawOut.data === "object" && !Array.isArray(rawOut.data)
        ? (rawOut.data as Record<string, unknown>)
        : null;
    const sanitizedLinks = normalizeWebhookLinks(rawOut.links);
    const derivedLinks = sanitizedLinks.length > 0 ? sanitizedLinks : extractWebhookLinks(rawData);

    webhookOutcome = {
      ok: Boolean(rawOut.ok),
      status: typeof rawOut.status === "number" ? rawOut.status : 0,
      durationMs: typeof rawOut.durationMs === "number" ? rawOut.durationMs : 0,
      transport:
        rawOut.transport === "server-proxy" ||
        rawOut.transport === "direct-browser" ||
        rawOut.transport === "local-only"
          ? rawOut.transport
          : "local-only",
      data: rawData,
      rawText: typeof rawOut.rawText === "string" ? rawOut.rawText.slice(0, 4000) : "",
      error: typeof rawOut.error === "string" ? rawOut.error : null,
      links: derivedLinks,
    };
  } else if (obj.webhookResult || obj.webhookError) {
    webhookOutcome = {
      ok: !obj.webhookError,
      status: obj.webhookError ? 0 : 200,
      durationMs: 0,
      transport: "direct-browser",
      data:
        obj.webhookResult && typeof obj.webhookResult === "object"
          ? (obj.webhookResult as Record<string, unknown>)
          : null,
      rawText: obj.webhookResult ? JSON.stringify(obj.webhookResult, null, 2) : "",
      error: typeof obj.webhookError === "string" ? obj.webhookError : null,
      links: legacyLinks,
    };
  }

  return {
    id: typeof obj.id === "string" ? obj.id : `DEP-${Date.now()}-${idx}`,
    createdAt: typeof obj.createdAt === "string" ? obj.createdAt : formatNowCs(),
    deployedAt: typeof obj.deployedAt === "string" ? obj.deployedAt : formatNowCs(),
    templateId,
    templateLabel:
      typeof obj.templateLabel === "string" ? obj.templateLabel : tpl.label,
    actionType:
      typeof obj.actionType === "string" &&
      VALID_ACTION_TYPES.has(obj.actionType as ActionType)
        ? (obj.actionType as ActionType)
        : tpl.actionType,
    targetKind:
      typeof obj.targetKind === "string" &&
      VALID_TARGET_KINDS.has(obj.targetKind as TargetKind)
        ? (obj.targetKind as TargetKind)
        : tpl.targetKind,
    fileExtension:
      typeof obj.fileExtension === "string" && obj.fileExtension.trim()
        ? obj.fileExtension.trim().slice(0, 16)
        : tpl.defaultExtension,
    customOutputType:
      typeof obj.customOutputType === "string" &&
      VALID_CUSTOM_OUTPUT_TYPES.has(obj.customOutputType as CustomOutputType)
        ? (obj.customOutputType as CustomOutputType)
        : undefined,
    title: typeof obj.title === "string" ? obj.title : tpl.label,
    target: typeof obj.target === "string" ? obj.target : "Neurčený cíl",
    summary: typeof obj.summary === "string" ? obj.summary : "",
    sourceMode: obj.sourceMode === "gemini" ? "gemini" : "local",
    verifiedFacts: Array.isArray(obj.verifiedFacts)
      ? obj.verifiedFacts.map(String)
      : [],
    legalOrProcessNotes: Array.isArray(obj.legalOrProcessNotes)
      ? obj.legalOrProcessNotes.map(String)
      : [],
    payload: typeof obj.payload === "string" ? obj.payload : "",
    previousPayload:
      typeof obj.previousPayload === "string" ? obj.previousPayload : null,
    status:
      obj.status === "WEBHOOK_ERROR" || obj.status === "DEPLOYED_LOCAL_ONLY"
        ? obj.status
        : obj.webhookError
          ? "WEBHOOK_ERROR"
          : "DEPLOYED",
    webhookOutcome,
    webhookResult:
      obj.webhookResult && typeof obj.webhookResult === "object" && !Array.isArray(obj.webhookResult)
        ? (obj.webhookResult as Record<string, unknown>)
        : undefined,
    webhookError: typeof obj.webhookError === "string" ? obj.webhookError : undefined,
  };
}

export function normalizeInboxAlertItem(raw: unknown, idx: number): InboxAlertItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const title = typeof obj.title === "string" ? obj.title.trim().slice(0, 240) : "";
  const summary =
    typeof obj.summary === "string" ? obj.summary.trim().slice(0, 2000) : "";
  if (!title && !summary) return null;

  const suggestedTemplateId =
    typeof obj.suggestedTemplateId === "string" && obj.suggestedTemplateId in TEMPLATE_CATALOG
      ? (obj.suggestedTemplateId as TemplateId)
      : undefined;

  return {
    id:
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 120)
        : `ALR-${Date.now()}-${idx}`,
    receivedAt:
      typeof obj.receivedAt === "string" && obj.receivedAt.trim()
        ? obj.receivedAt.trim().slice(0, 80)
        : formatNowCs(),
    source:
      typeof obj.source === "string" && obj.source.trim()
        ? obj.source.trim().slice(0, 80)
        : "Webhook Inbox",
    title: title || "Upozornění z webhooku",
    summary,
    ...(suggestedTemplateId ? { suggestedTemplateId } : {}),
    ...(typeof obj.suggestedTarget === "string" && obj.suggestedTarget.trim()
      ? { suggestedTarget: obj.suggestedTarget.trim().slice(0, 300) }
      : {}),
    ...(typeof obj.suggestedPrompt === "string" && obj.suggestedPrompt.trim()
      ? { suggestedPrompt: obj.suggestedPrompt.trim().slice(0, 8000) }
      : {}),
    handled: Boolean(obj.handled),
  };
}

export function parseInboxAlertsResponse(rawData: unknown): InboxAlertItem[] {
  if (!rawData) return [];

  let candidates: unknown[] = [];
  if (Array.isArray(rawData)) {
    candidates = rawData;
  } else if (typeof rawData === "object") {
    const root = rawData as Record<string, unknown>;
    const nested =
      root.result && typeof root.result === "object" && !Array.isArray(root.result)
        ? (root.result as Record<string, unknown>)
        : root;

    if (Array.isArray(nested.alerts)) {
      candidates = nested.alerts;
    } else if (Array.isArray(nested.inboxAlerts)) {
      candidates = nested.inboxAlerts;
    } else if (Array.isArray(nested.items)) {
      candidates = nested.items;
    } else if (Array.isArray(root.alerts)) {
      candidates = root.alerts;
    } else if (Array.isArray(root.inboxAlerts)) {
      candidates = root.inboxAlerts;
    } else if (Array.isArray(root.items)) {
      candidates = root.items;
    }
  }

  return candidates
    .slice(0, 50)
    .map((entry, idx) => normalizeInboxAlertItem(entry, idx))
    .filter((item): item is InboxAlertItem => item !== null);
}

export function normalizeState(parsed: unknown): DomeCoreState {
  const base = createDefaultState();
  if (!parsed || typeof parsed !== "object") return base;
  const obj = parsed as Record<string, unknown>;
  const rawProfile =
    obj.profile && typeof obj.profile === "object"
      ? (obj.profile as Record<string, unknown>)
      : {};

  return {
    webhookUrl:
      typeof obj.webhookUrl === "string" && obj.webhookUrl.trim()
        ? obj.webhookUrl.trim()
        : DEFAULT_WEBHOOK_URL,
    webhookToken: typeof obj.webhookToken === "string" ? obj.webhookToken : "",
    serverProxyUrl: sanitizeServerProxyUrl(obj.serverProxyUrl),
    preferAiMode:
      typeof obj.preferAiMode === "boolean" ? obj.preferAiMode : true,
    useServerProxy:
      typeof obj.useServerProxy === "boolean" ? obj.useServerProxy : true,
    profile: {
      name:
        typeof rawProfile.name === "string"
          ? rawProfile.name
          : base.profile.name,
      ds: typeof rawProfile.ds === "string" ? rawProfile.ds : base.profile.ds,
      address:
        typeof rawProfile.address === "string"
          ? rawProfile.address
          : base.profile.address,
      contact:
        typeof rawProfile.contact === "string"
          ? rawProfile.contact
          : base.profile.contact,
      rules:
        typeof rawProfile.rules === "string"
          ? rawProfile.rules
          : base.profile.rules,
    },
    queue: Array.isArray(obj.queue)
      ? obj.queue
          .map((item, i) => normalizeQueueItem(item, i))
          .filter((x): x is QueueItem => x !== null)
      : [],
    deployed: Array.isArray(obj.deployed)
      ? obj.deployed
          .map((item, i) => normalizeDeployedItem(item, i))
          .filter((x): x is DeployedItem => x !== null)
      : [],
    inboxAlerts: Array.isArray(obj.inboxAlerts)
      ? obj.inboxAlerts
          .map((item, i) => normalizeInboxAlertItem(item, i))
          .filter((x): x is InboxAlertItem => x !== null)
      : [],
    logs: Array.isArray(obj.logs)
      ? obj.logs.map((entry, i) => normalizeLogEntry(entry, i))
      : [],
  };
}

export function loadState(): DomeCoreState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return normalizeState(JSON.parse(raw));
    }
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const migrated = normalizeState(JSON.parse(legacyRaw));
        saveState(migrated);
        return migrated;
      }
    }
    return createDefaultState();
  } catch {
    return createDefaultState();
  }
}

export function saveState(state: DomeCoreState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
