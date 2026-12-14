import type {
  ActionMeta,
  CustomOutputType,
  InboxAlertItem,
  QueueItem,
  TargetKind,
  TemplateId,
  UserProfile,
  WebhookDispatchOutcome,
} from "../types";
import {
  extractWebhookLinks,
  parseInboxAlertsResponse,
  sanitizeServerProxyUrl,
} from "./storage";
import {
  buildColabNotebookJson,
  buildLocalDraft,
  parseColabNotebook,
  runPreflightCheck,
  TEMPLATE_CATALOG,
} from "./templates";

export interface CapabilitiesInfo {
  geminiAvailable: boolean;
  model: string;
}

export async function fetchCapabilities(): Promise<CapabilitiesInfo> {
  try {
    const res = await fetch("/api/capabilities", { cache: "no-store" });
    if (!res.ok) {
      return { geminiAvailable: false, model: "gemini-4-hydrogen" };
    }
    const data = (await res.json()) as Partial<CapabilitiesInfo>;
    return {
      geminiAvailable: Boolean(data.geminiAvailable),
      model: typeof data.model === "string" ? data.model : "gemini-4-hydrogen",
    };
  } catch {
    return { geminiAvailable: false, model: "gemini-4-hydrogen" };
  }
}

export interface DraftGenerationResult {
  item: Omit<QueueItem, "id" | "createdAt" | "status">;
  fallbackMessage: string | null;
}

export async function generateDraft(params: {
  templateId: TemplateId;
  prompt: string;
  target: string;
  profile: UserProfile;
  useGemini: boolean;
  customOutputType?: CustomOutputType;
}): Promise<DraftGenerationResult> {
  const { templateId, prompt, target, profile, useGemini, customOutputType } =
    params;
  const tpl = TEMPLATE_CATALOG[templateId];
  const localDraft = buildLocalDraft(
    templateId,
    prompt,
    target,
    profile,
    customOutputType
  );
  const preflight = runPreflightCheck(templateId, prompt, target);

  if (!useGemini) {
    return {
      item: {
        templateId,
        templateLabel: tpl.label,
        actionType: localDraft.actionType,
        targetKind: localDraft.targetKind,
        fileExtension: localDraft.fileExtension,
        customOutputType: localDraft.customOutputType,
        title: localDraft.title,
        target: localDraft.target,
        summary: localDraft.summary,
        sourceMode: "local",
        verifiedFacts: localDraft.verifiedFacts,
        legalOrProcessNotes: localDraft.legalOrProcessNotes,
        missingFields: preflight.missingFields,
        preflightChecks: preflight.checks,
        preflight: localDraft.preflight,
        meta: localDraft.meta,
        payload: localDraft.payload,
      },
      fallbackMessage: null,
    };
  }

  try {
    const res = await fetch("/api/gemini/draft", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        templateId,
        templateLabel: tpl.label,
        actionType: localDraft.actionType,
        targetKind: localDraft.targetKind,
        fileExtension: localDraft.fileExtension,
        customOutputType: localDraft.customOutputType,
        target: localDraft.target,
        profile,
        localMissingFields: preflight.missingFields,
      }),
    });

    if (!res.ok) {
      let reason = `HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { message?: string };
        if (errBody.message) reason = errBody.message;
      } catch {
        // ignore JSON parse error
      }
      throw new Error(reason);
    }

    const body = (await res.json()) as {
      draft?: {
        title?: string;
        summary?: string;
        verifiedFacts?: string[];
        legalOrProcessNotes?: string[];
        missingFields?: string[];
        payload?: string;
      };
    };

    const aiDraft = body.draft;
    if (
      !aiDraft ||
      typeof aiDraft.payload !== "string" ||
      !aiDraft.payload.trim()
    ) {
      throw new Error("Gemini vrátil neúplnou odpověď.");
    }

    let finalPayload = aiDraft.payload.trim();
    if (templateId === "GOOGLE_COLAB") {
      const parsedNb = parseColabNotebook(finalPayload);
      if (parsedNb) {
        finalPayload = JSON.stringify(parsedNb, null, 2);
      } else {
        finalPayload = buildColabNotebookJson({
          title: localDraft.target,
          prompt: prompt.trim(),
          author: profile.name || "Uživatel",
        });
      }
    }

    const mergedMissing = Array.from(
      new Set([
        ...preflight.missingFields,
        ...(Array.isArray(aiDraft.missingFields)
          ? aiDraft.missingFields.map(String).filter(Boolean)
          : []),
      ])
    );

    const finalTitle = aiDraft.title?.trim() || localDraft.title;

    return {
      item: {
        templateId,
        templateLabel: tpl.label,
        actionType: localDraft.actionType,
        targetKind: localDraft.targetKind,
        fileExtension: localDraft.fileExtension,
        customOutputType: localDraft.customOutputType,
        title: finalTitle,
        target: localDraft.target,
        summary: aiDraft.summary?.trim() || localDraft.summary,
        sourceMode: "gemini",
        verifiedFacts:
          Array.isArray(aiDraft.verifiedFacts) && aiDraft.verifiedFacts.length
            ? aiDraft.verifiedFacts.map(String)
            : localDraft.verifiedFacts,
        legalOrProcessNotes:
          Array.isArray(aiDraft.legalOrProcessNotes) &&
          aiDraft.legalOrProcessNotes.length
            ? aiDraft.legalOrProcessNotes.map(String)
            : localDraft.legalOrProcessNotes,
        missingFields: mergedMissing,
        preflightChecks: preflight.checks,
        preflight: {
          checks: preflight.checks,
          missingFields: mergedMissing,
          passedCount: preflight.passedCount,
          totalCount: preflight.totalCount,
        },
        meta: {
          ...localDraft.meta,
          title: finalTitle,
        },
        payload: finalPayload,
      },
      fallbackMessage: null,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : "Neznámá chyba Gemini";
    return {
      item: {
        templateId,
        templateLabel: tpl.label,
        actionType: localDraft.actionType,
        targetKind: localDraft.targetKind,
        fileExtension: localDraft.fileExtension,
        customOutputType: localDraft.customOutputType,
        title: localDraft.title,
        target: localDraft.target,
        summary: localDraft.summary,
        sourceMode: "local",
        verifiedFacts: localDraft.verifiedFacts,
        legalOrProcessNotes: localDraft.legalOrProcessNotes,
        missingFields: preflight.missingFields,
        preflightChecks: preflight.checks,
        preflight: localDraft.preflight,
        meta: localDraft.meta,
        payload: localDraft.payload,
      },
      fallbackMessage: `Přepnuto na lokální šablonu (${reason})`,
    };
  }
}

function tryExtractStructuredMeta(
  actionType: string,
  payload: string
): Record<string, unknown> | null {
  const trimmed = payload.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }

  if (actionType === "SEND_EMAIL") {
    const toMatch = payload.match(/^Příjemce:\s*(.+)$/m);
    const subjectMatch = payload.match(/^Předmět:\s*(.+)$/m);
    const bodyText = payload
      .replace(/^Příjemce:.*\r?\n?/m, "")
      .replace(/^Předmět:.*\r?\n?/m, "")
      .trim();
    return {
      to: toMatch ? toMatch[1].trim() : "",
      subject: subjectMatch ? subjectMatch[1].trim() : "",
      body: bodyText,
    };
  }

  return null;
}

export async function dispatchToWebhook(params: {
  webhookUrl: string;
  token: string;
  useServerProxy: boolean;
  serverProxyUrl?: string;
  actionType: string;
  target: string;
  targetKind: TargetKind;
  fileExtension: string;
  payload: string;
  meta: ActionMeta;
}): Promise<WebhookDispatchOutcome> {
  const cleanUrl = params.webhookUrl.trim();
  if (!cleanUrl) {
    return {
      ok: true,
      status: 0,
      durationMs: 0,
      transport: "local-only",
      data: null,
      rawText: "",
      error: null,
      links: [],
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cleanUrl);
  } catch {
    return {
      ok: false,
      status: 0,
      durationMs: 0,
      transport: params.useServerProxy ? "server-proxy" : "direct-browser",
      data: null,
      rawText: "",
      error: "Neplatný formát Webhook URL.",
      links: [],
    };
  }

  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
    return {
      ok: false,
      status: 0,
      durationMs: 0,
      transport: params.useServerProxy ? "server-proxy" : "direct-browser",
      data: null,
      rawText: "",
      error: "Webhook URL musí používat HTTPS bez přihlašovacích údajů.",
      links: [],
    };
  }

  const structured = tryExtractStructuredMeta(params.actionType, params.payload);
  const enrichedMeta: ActionMeta = structured
    ? { ...params.meta, structured }
    : params.meta;

  if (params.useServerProxy) {
    const proxyEndpoint = sanitizeServerProxyUrl(params.serverProxyUrl);
    try {
      const proxyRes = await fetch(proxyEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: cleanUrl,
          token: params.token,
          actionType: params.actionType,
          target: params.target,
          targetKind: params.targetKind,
          fileExtension: params.fileExtension,
          payload: params.payload,
          meta: enrichedMeta,
        }),
      });

      if (proxyRes.status !== 404) {
        let result: {
          ok?: boolean;
          status?: number;
          durationMs?: number;
          data?: Record<string, unknown> | null;
          rawText?: string;
          error?: string | null;
        } | null = null;
        try {
          result = (await proxyRes.json()) as {
            ok?: boolean;
            status?: number;
            durationMs?: number;
            data?: Record<string, unknown> | null;
            rawText?: string;
            error?: string | null;
          };
        } catch {
          result = null;
        }

        if (proxyRes.ok && result) {
          return {
            ok: Boolean(result.ok),
            status: typeof result.status === "number" ? result.status : proxyRes.status,
            durationMs: typeof result.durationMs === "number" ? result.durationMs : 0,
            transport: "server-proxy",
            data: result.data ?? null,
            rawText: typeof result.rawText === "string" ? result.rawText : "",
            error: result.error ?? null,
            links: extractWebhookLinks(result.data),
          };
        }

        return {
          ok: false,
          status: proxyRes.status,
          durationMs: 0,
          transport: "server-proxy",
          data: null,
          rawText: "",
          error:
            result?.error ||
            `Server proxy odmítl požadavek (HTTP ${proxyRes.status}).`,
          links: [],
        };
      }
    } catch {
      // Fall through to direct browser POST only if proxy endpoint itself is unreachable
    }
  }

  const started = Date.now();
  try {
    const directRes = await fetch(cleanUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        token: params.token || "",
        actionType: params.actionType,
        target: params.target,
        targetKind: params.targetKind,
        fileExtension: params.fileExtension,
        payload: params.payload,
        meta: enrichedMeta,
      }),
    });
    const durationMs = Date.now() - started;
    const rawText = await directRes.text();
    let parsed: Record<string, unknown> | null = null;
    try {
      const json = JSON.parse(rawText);
      if (json && typeof json === "object") {
        parsed = json as Record<string, unknown>;
      }
    } catch {
      parsed = null;
    }

    const appError =
      parsed && parsed.ok === false
        ? String(parsed.error || parsed.message || "Webhook vrátil ok=false.")
        : null;

    return {
      ok: directRes.ok && !appError,
      status: directRes.status,
      durationMs,
      transport: "direct-browser",
      data: parsed,
      rawText: rawText.slice(0, 4000),
      error: !directRes.ok
        ? `HTTP ${directRes.status} ${directRes.statusText}`
        : appError,
      links: extractWebhookLinks(parsed),
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      durationMs: Date.now() - started,
      transport: "direct-browser",
      data: null,
      rawText: "",
      error:
        err instanceof Error
          ? err.message
          : "Nepodařilo se odeslat požadavek na webhook.",
      links: [],
    };
  }
}

export interface InboxSyncOutcome {
  ok: boolean;
  status: number;
  durationMs: number;
  transport: "server-proxy" | "direct-browser" | "local-only";
  alerts: InboxAlertItem[];
  error: string | null;
}

export async function fetchInboxAlertsFromWebhook(params: {
  webhookUrl: string;
  token: string;
  useServerProxy: boolean;
}): Promise<InboxSyncOutcome> {
  const cleanUrl = params.webhookUrl.trim();
  if (!cleanUrl) {
    return {
      ok: false,
      status: 0,
      durationMs: 0,
      transport: "local-only",
      alerts: [],
      error: "Webhook URL není nastaveno. Zadej ho v Profil & Webhook.",
    };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(cleanUrl);
  } catch {
    return {
      ok: false,
      status: 0,
      durationMs: 0,
      transport: params.useServerProxy ? "server-proxy" : "direct-browser",
      alerts: [],
      error: "Neplatný formát Webhook URL.",
    };
  }

  if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password) {
    return {
      ok: false,
      status: 0,
      durationMs: 0,
      transport: params.useServerProxy ? "server-proxy" : "direct-browser",
      alerts: [],
      error: "Webhook URL musí používat HTTPS bez přihlašovacích údajů.",
    };
  }

  if (params.useServerProxy) {
    try {
      const proxyRes = await fetch("/api/inbox/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: cleanUrl,
          token: params.token,
        }),
      });

      if (proxyRes.status !== 404) {
        let result: {
          ok?: boolean;
          status?: number;
          durationMs?: number;
          data?: unknown;
          error?: string | null;
        } | null = null;
        try {
          result = (await proxyRes.json()) as {
            ok?: boolean;
            status?: number;
            durationMs?: number;
            data?: unknown;
            error?: string | null;
          };
        } catch {
          result = null;
        }

        if (proxyRes.ok && result) {
          return {
            ok: Boolean(result.ok),
            status: typeof result.status === "number" ? result.status : proxyRes.status,
            durationMs: typeof result.durationMs === "number" ? result.durationMs : 0,
            transport: "server-proxy",
            alerts: parseInboxAlertsResponse(result.data),
            error: result.error ?? null,
          };
        }

        return {
          ok: false,
          status: proxyRes.status,
          durationMs: 0,
          transport: "server-proxy",
          alerts: [],
          error:
            result?.error ||
            `Server proxy odmítl synchronizaci inboxu (HTTP ${proxyRes.status}).`,
        };
      }
    } catch {
      // Fall through only when server endpoint is unreachable
    }
  }

  const started = Date.now();
  try {
    const directRes = await fetch(cleanUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        token: params.token || "",
        actionType: "FETCH_INBOX_ALERTS",
        target: "00_INBOX",
        targetKind: "OTHER",
        fileExtension: ".json",
        payload: "",
        meta: { source: "dome-core-inbox-sync" },
      }),
    });
    const durationMs = Date.now() - started;
    const rawText = await directRes.text();
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }

    const appError =
      parsed &&
      typeof parsed === "object" &&
      "ok" in parsed &&
      (parsed as { ok?: unknown }).ok === false
        ? String(
            (parsed as { error?: unknown; message?: unknown }).error ||
              (parsed as { message?: unknown }).message ||
              "Webhook vrátil ok=false."
          )
        : null;

    return {
      ok: directRes.ok && !appError,
      status: directRes.status,
      durationMs,
      transport: "direct-browser",
      alerts: parseInboxAlertsResponse(parsed),
      error: !directRes.ok
        ? `HTTP ${directRes.status} ${directRes.statusText}`
        : appError,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      durationMs: Date.now() - started,
      transport: "direct-browser",
      alerts: [],
      error:
        err instanceof Error
          ? err.message
          : "Nepodařilo se načíst upozornění z webhooku.",
    };
  }
}
