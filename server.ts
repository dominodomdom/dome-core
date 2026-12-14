import "dotenv/config";
import dns from "node:dns/promises";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { GoogleGenAI, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = "gemini-4-hydrogen";

const MAX_WEBHOOK_URL_LENGTH = 2048;
const MAX_PROMPT_LENGTH = 40000;
const MAX_TARGET_LENGTH = 500;
const MAX_WEBHOOK_PAYLOAD_LENGTH = 1_500_000;
const MAX_WEBHOOK_REDIRECTS = 5;

function isPrivateOrBlockedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, "");
  if (net.isIPv4(clean)) {
    const parts = clean.split(".").map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
      return true;
    }
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    const lower = clean.toLowerCase();
    if (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fe8") ||
      lower.startsWith("fe9") ||
      lower.startsWith("fea") ||
      lower.startsWith("feb") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("ff") ||
      lower.startsWith("64:ff9b:") ||
      lower.startsWith("100::") ||
      lower.startsWith("2001:db8:")
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validateExternalWebhookUrl(rawUrl: string): Promise<URL> {
  if (rawUrl.length > MAX_WEBHOOK_URL_LENGTH) {
    throw new Error("Webhook URL překračuje povolenou délku.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Neplatný formát Webhook URL.");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("Webhook URL musí používat zabezpečený protokol HTTPS.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Webhook URL nesmí obsahovat přihlašovací údaje.");
  }

  const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "metadata.google.internal"
  ) {
    throw new Error("Interní nebo lokální adresy nejsou pro webhook povoleny.");
  }

  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error("Privátní nebo loopback IP adresa není pro webhook povolena.");
    }
    return parsed;
  }

  const resolved = await dns.lookup(host, { all: true });
  if (!resolved.length) {
    throw new Error("Cílovou doménu webhooku se nepodařilo přeložit.");
  }
  for (const entry of resolved) {
    if (isPrivateOrBlockedIp(entry.address)) {
      throw new Error("Cílová adresa webhooku směřuje do privátní sítě.");
    }
  }

  return parsed;
}

async function fetchWithValidatedRedirects(
  initialUrl: URL,
  payloadBody: string,
  timeoutMs = 25000
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let currentUrl = initialUrl;
    let method: "POST" | "GET" = "POST";
    let body: string | undefined = payloadBody;

    for (let hop = 0; hop <= MAX_WEBHOOK_REDIRECTS; hop += 1) {
      const headers: Record<string, string> = {};
      if (method === "POST") {
        headers["Content-Type"] = "text/plain;charset=utf-8";
      }

      const response = await fetch(currentUrl.toString(), {
        method,
        headers,
        body: method === "POST" ? body : undefined,
        redirect: "manual",
        signal: controller.signal,
      });

      const isRedirect =
        response.status === 301 ||
        response.status === 302 ||
        response.status === 303 ||
        response.status === 307 ||
        response.status === 308;

      if (!isRedirect) {
        return response;
      }

      const location = response.headers.get("location");
      if (!location) {
        return response;
      }

      if (hop === MAX_WEBHOOK_REDIRECTS) {
        throw new Error("Webhook překročil maximální počet přesměrování.");
      }

      const resolvedTarget = new URL(location, currentUrl).toString();
      currentUrl = await validateExternalWebhookUrl(resolvedTarget);

      if (response.status === 301 || response.status === 302 || response.status === 303) {
        method = "GET";
        body = undefined;
      }
    }

    throw new Error("Nepodařilo se dokončit přesměrování webhooku.");
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Vypršel časový limit webhooku (25 s).");
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", true);

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  app.use(express.json({ limit: "2mb" }));

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && typeof err === "object" && "type" in err) {
        const type = (err as { type?: string }).type;
        if (type === "entity.too.large") {
          res.status(413).json({
            ok: false,
            error: "PAYLOAD_TOO_LARGE",
            message: "Požadavek překračuje maximální povolenou velikost (2 MB).",
          });
          return;
        }
        if (type === "entity.parse.failed") {
          res.status(400).json({
            ok: false,
            error: "INVALID_JSON",
            message: "Tělo požadavku není platný JSON.",
          });
          return;
        }
      }
      next(err);
    }
  );

  app.get("/api/capabilities", (_req, res) => {
    const geminiAvailable = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({
      geminiAvailable,
      model: GEMINI_MODEL,
    });
  });

  app.post("/api/gemini/draft", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "GEMINI_NOT_CONFIGURED",
        message: "Gemini API klíč není na serveru nakonfigurován. Použij lokální šablony.",
      });
      return;
    }

    const {
      prompt,
      templateId,
      templateLabel,
      actionType,
      targetKind,
      fileExtension,
      customOutputType,
      target,
      profile,
      localMissingFields,
    } = req.body ?? {};
    if (typeof prompt !== "string" || !prompt.trim()) {
      res.status(400).json({ error: "INVALID_INPUT", message: "Chybí zadání (prompt)." });
      return;
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
      res.status(400).json({
        error: "INVALID_INPUT",
        message: "Zadání je příliš dlouhé (max 40 000 znaků).",
      });
      return;
    }

    const safeTarget =
      typeof target === "string" ? target.trim().slice(0, MAX_TARGET_LENGTH) : "";
    const rawProfile =
      profile && typeof profile === "object" && !Array.isArray(profile)
        ? (profile as Record<string, unknown>)
        : {};
    const safeProfile = {
      name: typeof rawProfile.name === "string" ? rawProfile.name.slice(0, 200) : "",
      ds: typeof rawProfile.ds === "string" ? rawProfile.ds.slice(0, 64) : "",
      address:
        typeof rawProfile.address === "string" ? rawProfile.address.slice(0, 300) : "",
      contact:
        typeof rawProfile.contact === "string" ? rawProfile.contact.slice(0, 200) : "",
      rules: typeof rawProfile.rules === "string" ? rawProfile.rules.slice(0, 2000) : "",
    };
    const detectedMissing = Array.isArray(localMissingFields)
      ? localMissingFields
          .filter((item): item is string => typeof item === "string")
          .map((item) => item.slice(0, 200))
          .slice(0, 20)
      : [];

    const safeTemplateId =
      typeof templateId === "string" ? templateId.slice(0, 64) : "AUTO";
    const safeTemplateLabel =
      typeof templateLabel === "string" ? templateLabel.slice(0, 120) : safeTemplateId;
    const safeActionType =
      typeof actionType === "string" ? actionType.slice(0, 64) : "GENERIC";
    const safeTargetKind =
      typeof targetKind === "string" ? targetKind.slice(0, 32) : "OTHER";
    const safeExtension =
      typeof fileExtension === "string" ? fileExtension.slice(0, 16) : ".txt";
    const safeCustomOutput =
      typeof customOutputType === "string" ? customOutputType.slice(0, 32) : "";

    const systemInstruction = [
      "Jsi DOME CORE – osobní AI a exekuční asistent v českém jazyce.",
      "Vždy připravuj pouze koncept ke schválení uživatelem.",
      "STRIKTNÍ PRAVIDLA:",
      "1. Nikdy nevymýšlej spisové značky, čísla jednací, názvy GCP projektů, ID, API klíče, data, časy, e-maily ani částky, pokud nejsou výslovně v zadání nebo v profilu.",
      "2. Pokud klíčový údaj chybí, uveď ho v poli missingFields a v textu payloadu použij jasný zástupný symbol v hranatých závorkách (např. [DOPLNIT SP. ZN.], [DOPLNIT_PROJECT_ID], [DOPLNIT_REGION], [DOPLNIT DATUM], [DOPLNIT PŘÍJEMCE]).",
      "3. Odděluj ověřená fakta ze zadání/profilu (verifiedFacts) od právních/procesních úvah, požadovaných oprávnění, rizik a doporučení (legalOrProcessNotes).",
      "4. Formát pole payload podle šablony:",
      "   - SCRIPT_DEPLOY (DEPLOY_SCRIPT): čistý Google Apps Script / JavaScript kód.",
      "   - GOOGLE_COLAB (DEPLOY_COLAB): VALIDNÍ formátovaný Jupyter Notebook JSON (nbformat: 4, nbformat_minor: 5, metadata, cells s objekty { cell_type: 'markdown' | 'code', metadata: {}, source: ['řádek\\n', ...] }).",
      "   - GCP_CONSOLE (DEPLOY_GCP_SCRIPT): čistý bash skript pro Cloud Shell (#!/usr/bin/env bash, set -euo pipefail, gcloud příkazy, proměnné PROJECT_ID a REGION). V legalOrProcessNotes uveď požadované IAM role.",
      "   - CUSTOM_TARGET: výstup přesně podle customOutputType (script/config/document/email/calendar/task/sheet) a fileExtension.",
      "   - OFFICIAL_FILING (OFFICIAL_FILING): záhlaví podatele, skutkové okolnosti, právní rámec, návrh (petit).",
      "   - SCHEDULE_EXCUSE (SCHEDULE_EXCUSE): adresát, sp. zn. / č. j., datum, čas, důvod omluvy a žádost o náhradní termín.",
      "   - LEGAL_ANALYSIS (LEGAL_ANALYSIS): přesně 4 číslované části: 1) Ověřená fakta, 2) Právní / procesní úvaha, 3) Rizika, 4) Doporučený další krok.",
      "   - EMAIL_OUT (SEND_EMAIL): první dva řádky přesně 'Příjemce: ...' a 'Předmět: ...', následované tělem zprávy a podpisem.",
      "   - CALENDAR_EVENT (CREATE_CALENDAR_EVENT): validní formátovaný JSON objekt s klíči title, date, startTime, endTime, caseRef, description, owner.",
      "   - TASK_ITEM (CREATE_TASK): validní formátovaný JSON objekt s klíči title, dueDate, dueTime, caseRef, notes, assignee.",
      "   - SHEET_ROW (APPEND_SHEET_ROW): validní formátovaný JSON objekt s klíči sheetName, recordedAt, eventDate, caseRef, actor, summary, status.",
      "5. Odpovídej věcně, přehledně a bez zbytečné omáčky.",
    ].join("\n");

    const userContent = [
      `Šablona: ${safeTemplateLabel} (${safeTemplateId}) | ActionType: ${safeActionType} | TargetKind: ${safeTargetKind} | Ext: ${safeExtension}${safeCustomOutput ? ` | CustomOutput: ${safeCustomOutput}` : ""}`,
      `Cíl / spis / soubor / název: ${safeTarget || "neuvedeno"}`,
      `Profil uživatele: ${JSON.stringify(safeProfile)}`,
      `Předběžně zjištěné chybějící náležitosti (preflight): ${detectedMissing.length ? detectedMissing.join(", ") : "žádné"}`,
      `Zadání uživatele:\n${prompt.trim()}`,
    ].join("\n\n");

    try {
      const response = await ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: userContent,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: "Stručný věcný titulek akce." },
              summary: { type: Type.STRING, description: "Jednověté shrnutí účelu návrhu." },
              verifiedFacts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Pouze ověřená fakta převzatá ze zadání a profilu.",
              },
              legalOrProcessNotes: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Právní nebo procesní úvahy, rizika a další kroky.",
              },
              missingFields: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Údaje, které je nutné před schválením ověřit nebo doplnit.",
              },
              payload: {
                type: Type.STRING,
                description: "Kompletní text návrhu nebo zdrojový kód skriptu k revizi.",
              },
            },
            required: [
              "title",
              "summary",
              "verifiedFacts",
              "legalOrProcessNotes",
              "missingFields",
              "payload",
            ],
          },
        },
      });

      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);
      res.json({
        model: GEMINI_MODEL,
        draft: parsed,
      });
    } catch {
      res.status(502).json({
        error: "GEMINI_UPSTREAM_ERROR",
        message: "Chyba při komunikaci s Gemini API. Použita bude lokální šablona.",
      });
    }
  });

  app.post("/api/webhook/dispatch", async (req, res) => {
    const {
      webhookUrl,
      token,
      actionType,
      target,
      targetKind,
      fileExtension,
      payload,
      meta,
    } = req.body ?? {};
    if (typeof webhookUrl !== "string" || !webhookUrl.trim()) {
      res.status(400).json({ ok: false, error: "Chybí Webhook URL." });
      return;
    }

    if (typeof payload === "string" && payload.length > MAX_WEBHOOK_PAYLOAD_LENGTH) {
      res.status(413).json({
        ok: false,
        error: "Obsah k odeslání překračuje maximální povolenou velikost.",
      });
      return;
    }

    let validatedUrl: URL;
    try {
      validatedUrl = await validateExternalWebhookUrl(webhookUrl.trim());
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Neplatná Webhook URL.",
      });
      return;
    }

    const bodyJson = JSON.stringify({
      token: typeof token === "string" ? token.slice(0, 1024) : "",
      actionType:
        typeof actionType === "string" ? actionType.slice(0, 64) : "GENERIC",
      target:
        typeof target === "string" ? target.slice(0, MAX_TARGET_LENGTH) : "",
      targetKind:
        typeof targetKind === "string" ? targetKind.slice(0, 32) : "OTHER",
      fileExtension:
        typeof fileExtension === "string" ? fileExtension.slice(0, 16) : ".txt",
      payload: typeof payload === "string" ? payload : "",
      meta: meta && typeof meta === "object" && !Array.isArray(meta) ? meta : {},
    });

    const started = Date.now();
    try {
      const upstream = await fetchWithValidatedRedirects(validatedUrl, bodyJson, 25000);

      const durationMs = Date.now() - started;
      const rawText = (await upstream.text()).slice(0, 16000);
      let parsedData: unknown = null;
      try {
        parsedData = JSON.parse(rawText);
      } catch {
        parsedData = null;
      }

      const appError =
        parsedData &&
        typeof parsedData === "object" &&
        "ok" in parsedData &&
        (parsedData as { ok?: unknown }).ok === false
          ? String(
              (parsedData as { error?: unknown; message?: unknown }).error ||
                (parsedData as { message?: unknown }).message ||
                "Webhook vrátil stav ok=false."
            )
          : null;

      const isOk = upstream.ok && !appError;
      res.status(200).json({
        ok: isOk,
        status: upstream.status,
        durationMs,
        data: parsedData,
        rawText: rawText.slice(0, 4000),
        error: !upstream.ok
          ? `HTTP ${upstream.status} ${upstream.statusText}`
          : appError,
      });
    } catch (err) {
      const durationMs = Date.now() - started;
      const message =
        err instanceof Error
          ? err.name === "TimeoutError"
            ? "Vypršel časový limit webhooku (25 s)."
            : err.message
          : "Nepodařilo se spojit s webhookem.";
      res.status(200).json({
        ok: false,
        status: 0,
        durationMs,
        data: null,
        rawText: "",
        error: message,
      });
    }
  });

  app.post("/api/inbox/sync", async (req, res) => {
    const { webhookUrl, token } = req.body ?? {};
    if (typeof webhookUrl !== "string" || !webhookUrl.trim()) {
      res.status(400).json({ ok: false, error: "Chybí Webhook URL." });
      return;
    }

    let validatedUrl: URL;
    try {
      validatedUrl = await validateExternalWebhookUrl(webhookUrl.trim());
    } catch (err) {
      res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : "Neplatná Webhook URL.",
      });
      return;
    }

    const bodyJson = JSON.stringify({
      token: typeof token === "string" ? token.slice(0, 1024) : "",
      actionType: "FETCH_INBOX_ALERTS",
      target: "00_INBOX",
      targetKind: "OTHER",
      fileExtension: ".json",
      payload: "",
      meta: { source: "dome-core-inbox-sync" },
    });

    const started = Date.now();
    try {
      const upstream = await fetchWithValidatedRedirects(validatedUrl, bodyJson, 20000);
      const durationMs = Date.now() - started;
      const rawText = (await upstream.text()).slice(0, 32000);
      let parsedData: unknown = null;
      try {
        parsedData = JSON.parse(rawText);
      } catch {
        parsedData = null;
      }

      const appError =
        parsedData &&
        typeof parsedData === "object" &&
        "ok" in parsedData &&
        (parsedData as { ok?: unknown }).ok === false
          ? String(
              (parsedData as { error?: unknown; message?: unknown }).error ||
                (parsedData as { message?: unknown }).message ||
                "Webhook vrátil stav ok=false."
            )
          : null;

      res.status(200).json({
        ok: upstream.ok && !appError,
        status: upstream.status,
        durationMs,
        data: parsedData,
        rawText: rawText.slice(0, 4000),
        error: !upstream.ok
          ? `HTTP ${upstream.status} ${upstream.statusText}`
          : appError,
      });
    } catch (err) {
      const durationMs = Date.now() - started;
      const message =
        err instanceof Error
          ? err.name === "TimeoutError"
            ? "Vypršel časový limit synchronizace inboxu (20 s)."
            : err.message
          : "Nepodařilo se načíst upozornění z webhooku.";
      res.status(200).json({
        ok: false,
        status: 0,
        durationMs,
        data: null,
        rawText: "",
        error: message,
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        port: PORT,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`DOME CORE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
