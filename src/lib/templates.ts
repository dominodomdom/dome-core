import type {
  ActionMeta,
  ActionType,
  ColabNotebook,
  CustomOutputType,
  PreflightCheckItem,
  PreflightResult,
  TargetKind,
  TemplateDefinition,
  TemplateId,
  UserProfile,
} from "../types";

export const DEFAULT_WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbznA9alabv6JHpnkbxBh9Vi5_z61LaqJLRzXTLEtGyvgRLkCwDSbz6rAH1puhHxozqdOA/exec";

export const CUSTOM_OUTPUT_OPTIONS: Array<{
  id: CustomOutputType;
  label: string;
  actionType: ActionType;
  defaultExtension: string;
  isStructured: boolean;
}> = [
  {
    id: "script",
    label: "Skript (.sh / .gs / .py / .ts)",
    actionType: "DEPLOY_SCRIPT",
    defaultExtension: ".sh",
    isStructured: true,
  },
  {
    id: "config",
    label: "Konfigurace (.yaml / .json / .env)",
    actionType: "DEPLOY_CONFIG",
    defaultExtension: ".yaml",
    isStructured: true,
  },
  {
    id: "document",
    label: "Poznámka / dokument / podklad (.md / .txt)",
    actionType: "SAVE_DOCUMENT",
    defaultExtension: ".md",
    isStructured: false,
  },
  {
    id: "email",
    label: "E-mail (.txt)",
    actionType: "SEND_EMAIL",
    defaultExtension: ".txt",
    isStructured: false,
  },
  {
    id: "calendar",
    label: "Událost v kalendáři (.json)",
    actionType: "CREATE_CALENDAR_EVENT",
    defaultExtension: ".json",
    isStructured: true,
  },
  {
    id: "task",
    label: "Úkol / lhůta (.json)",
    actionType: "CREATE_TASK",
    defaultExtension: ".json",
    isStructured: true,
  },
  {
    id: "sheet",
    label: "Řádek do tabulky (.json)",
    actionType: "APPEND_SHEET_ROW",
    defaultExtension: ".json",
    isStructured: true,
  },
];

export const TEMPLATE_CATALOG: Record<TemplateId, TemplateDefinition> = {
  SCRIPT_DEPLOY: {
    id: "SCRIPT_DEPLOY",
    label: "Google Apps Script (.gs)",
    shortLabel: "Apps Script",
    actionType: "DEPLOY_SCRIPT",
    targetKind: "APPS_SCRIPT",
    defaultExtension: ".gs",
    description:
      "Připraví Apps Script soubor (.gs) se záhlavím, zálohou předchozí verze a rollbackem.",
    targetPlaceholder: "Např. inboxRouter.gs",
    sampleTarget: "inboxRouter.gs",
    samplePrompt:
      "Napiš a připrav k nasazení Google Apps Script funkci, která zkontroluje soubory v 00_INBOX a zaloguje jejich názvy.",
    isStructuredCodeOrJson: true,
  },
  GOOGLE_COLAB: {
    id: "GOOGLE_COLAB",
    label: "Google Colab Notebook (.ipynb)",
    shortLabel: "Colab .ipynb",
    actionType: "DEPLOY_COLAB",
    targetKind: "COLAB",
    defaultExtension: ".ipynb",
    description:
      "Vygeneruje platný Jupyter Notebook (.ipynb JSON) s buňkami markdown a code připravený pro Google Colab.",
    targetPlaceholder: "Např. analyza_dokumentu.ipynb",
    sampleTarget: "analyza_dokumentu.ipynb",
    samplePrompt:
      "Vytvoř Google Colab notebook v Pythonu pro načtení CSV exportu z DOME CORE, kontrolu počtu záznamů a výpis souhrnné tabulky.",
    isStructuredCodeOrJson: true,
  },
  GCP_CONSOLE: {
    id: "GCP_CONSOLE",
    label: "Google Cloud Console / Cloud Shell (.sh)",
    shortLabel: "GCP Shell",
    actionType: "DEPLOY_GCP_SCRIPT",
    targetKind: "GCP",
    defaultExtension: ".sh",
    description:
      "Připraví skript s gcloud příkazy nebo konfigurací pro Cloud Shell a vyznačí oprávnění i proměnné k doplnění.",
    targetPlaceholder: "Např. deploy-cloudrun.sh",
    sampleTarget: "deploy-cloudrun.sh",
    samplePrompt:
      "Připrav gcloud skript pro Cloud Shell v projektu [DOPLNIT PROJECT_ID], region europe-west1, který vypíše stav Cloud Run služeb a zkontroluje IAM role.",
    isStructuredCodeOrJson: true,
  },
  OFFICIAL_FILING: {
    id: "OFFICIAL_FILING",
    label: "Úřední podání / opravný prostředek",
    shortLabel: "Podání",
    actionType: "OFFICIAL_FILING",
    targetKind: "OTHER",
    defaultExtension: ".txt",
    description:
      "Strukturované podání se záhlavím podatele, skutkovými okolnostmi a návrhem (petitem).",
    targetPlaceholder: "Např. Městský soud / sp. zn. SZ P4/489404/26",
    sampleTarget: "SZ P4/489404/26",
    samplePrompt:
      "Připrav odvolání proti rozhodnutí o přestupku sp. zn. SZ P4/489404/26 doručenému 4. 12. 2026 s návrhem na zrušení rozhodnutí.",
    isStructuredCodeOrJson: false,
  },
  SCHEDULE_EXCUSE: {
    id: "SCHEDULE_EXCUSE",
    label: "Omluva / změna termínu",
    shortLabel: "Omluva",
    actionType: "SCHEDULE_EXCUSE",
    targetKind: "OTHER",
    defaultExtension: ".txt",
    description:
      "Věcná omluva z jednání s datem, časem, sp. zn. / č. j., důvodem a žádostí o náhradní termín.",
    targetPlaceholder: "Např. Úřad práce ČR – sp. zn. 1494-25-A",
    sampleTarget: "Úřad práce ČR – sp. zn. 1494-25-A",
    samplePrompt:
      "Omlouvám se z jednání dne 6. 1. 2027 v 09:45 z důvodu kolize s hlavním líčením u soudu v 10:00.",
    isStructuredCodeOrJson: false,
  },
  LEGAL_ANALYSIS: {
    id: "LEGAL_ANALYSIS",
    label: "Právní analýza a rizika",
    shortLabel: "Analýza",
    actionType: "LEGAL_ANALYSIS",
    targetKind: "OTHER",
    defaultExtension: ".txt",
    description:
      "Rozdělení na 1) ověřená fakta, 2) právní/procesní úvahu, 3) rizika, 4) doporučený další krok.",
    targetPlaceholder: "Např. 2 T 56/2026 – obhajoba",
    sampleTarget: "2 T 56/2026 – obhajoba",
    samplePrompt:
      "Udělej krátkou právní analýzu a seznam rizik k požadavku na 100% bezplatnou obhajobu při příjmu 5 500 Kč měsíčně.",
    isStructuredCodeOrJson: false,
  },
  EMAIL_OUT: {
    id: "EMAIL_OUT",
    label: "Návrh e-mailové zprávy",
    shortLabel: "E-mail",
    actionType: "SEND_EMAIL",
    targetKind: "EMAIL",
    defaultExtension: ".txt",
    description:
      "Návrh e-mailu s příjemcem, předmětem a tělem zprávy připravený k revizi.",
    targetPlaceholder: "Např. podatelna@urad.cz | Konzultace podkladů",
    sampleTarget: "podatelna@urad.cz | Konzultace podkladů",
    samplePrompt:
      "Napiš věcný e-mail s prosbou o krátkou konzultaci k připraveným podkladům a termínům.",
    isStructuredCodeOrJson: false,
  },
  CALENDAR_EVENT: {
    id: "CALENDAR_EVENT",
    label: "Událost / termín v kalendáři",
    shortLabel: "Kalendář",
    actionType: "CREATE_CALENDAR_EVENT",
    targetKind: "CALENDAR",
    defaultExtension: ".json",
    description:
      "Příprava události nebo jednání pro kalendář (název, začátek/konec, popis).",
    targetPlaceholder: "Např. Hlavní líčení – Obvodní soud",
    sampleTarget: "Hlavní líčení – Obvodní soud",
    samplePrompt:
      "Naplánuj termín jednání dne 6. 1. 2027 od 10:00 do 11:30, spis 2 T 56/2026, vzít si občanský průkaz a písemné podání.",
    isStructuredCodeOrJson: true,
  },
  TASK_ITEM: {
    id: "TASK_ITEM",
    label: "Úkol / procesní lhůta",
    shortLabel: "Úkol",
    actionType: "CREATE_TASK",
    targetKind: "TASK",
    defaultExtension: ".json",
    description:
      "Příprava úkolu nebo hlídané lhůty (název, termín splnění, poznámka).",
    targetPlaceholder: "Např. Podat odvolání SZ P4/489404/26",
    sampleTarget: "Podat odvolání SZ P4/489404/26",
    samplePrompt:
      "Vytvoř úkol zkontrolovat doručenku a podat odvolání nejpozději do 18. 12. 2026 přes datovou schránku.",
    isStructuredCodeOrJson: true,
  },
  SHEET_ROW: {
    id: "SHEET_ROW",
    label: "Zápis do přehledové tabulky",
    shortLabel: "Tabulka",
    actionType: "APPEND_SHEET_ROW",
    targetKind: "SHEET",
    defaultExtension: ".json",
    description:
      "Připraví strukturovaný záznam (řádek) pro zapsání do přehledové tabulky Google Sheets.",
    targetPlaceholder: "Např. Evidence_Podani",
    sampleTarget: "Evidence_Podani",
    samplePrompt:
      "Zapiš do evidence podání ze dne 10. 12. 2026 pro spis SZ P4/489404/26, stav: připraveno k odeslání datovou schránkou.",
    isStructuredCodeOrJson: true,
  },
  CUSTOM_TARGET: {
    id: "CUSTOM_TARGET",
    label: "Vlastní cíl / GitHub / dokument",
    shortLabel: "Vlastní cíl",
    actionType: "SAVE_DOCUMENT",
    targetKind: "OTHER",
    defaultExtension: ".md",
    description:
      "Libovolný vlastní cíl (GitHub soubor, endpoint, konfigurace, dokument) s volbou typu výstupu.",
    targetPlaceholder: "Např. github:repo/docs/poznamka.md nebo custom-config.yaml",
    sampleTarget: "docs/poznamka-dome.md",
    samplePrompt:
      "Připrav přehledový markdown podklad pro repozitář se shrnutím schvalovacích kroků a bezpečného nasazení.",
    isStructuredCodeOrJson: false,
  },
};

export const TEMPLATE_ORDER: TemplateId[] = [
  "SCRIPT_DEPLOY",
  "GOOGLE_COLAB",
  "GCP_CONSOLE",
  "OFFICIAL_FILING",
  "SCHEDULE_EXCUSE",
  "LEGAL_ANALYSIS",
  "EMAIL_OUT",
  "CALENDAR_EVENT",
  "TASK_ITEM",
  "SHEET_ROW",
  "CUSTOM_TARGET",
];

export interface WorkflowBundleStepOption {
  templateId: TemplateId;
  label: string;
  description: string;
}

export const WORKFLOW_BUNDLE_STEPS: WorkflowBundleStepOption[] = [
  {
    templateId: "TASK_ITEM",
    label: "Přidat úkol / lhůtu",
    description: "Vytvoří samostatný úkol ke schválení s přenesenými daty a sp. zn.",
  },
  {
    templateId: "SHEET_ROW",
    label: "Zapsat do evidence (tabulka)",
    description: "Připraví řádek do přehledové tabulky jako samostatnou položku fronty.",
  },
  {
    templateId: "CALENDAR_EVENT",
    label: "Vytvořit termín v kalendáři",
    description: "Připraví událost v kalendáři, pokud zadání obsahuje datum a čas.",
  },
];

export function buildFollowUpPromptAndTarget(params: {
  followUpTemplateId: TemplateId;
  primaryTemplateId: TemplateId;
  primaryPrompt: string;
  primaryTarget: string;
}): { target: string; prompt: string } {
  const { followUpTemplateId, primaryTemplateId, primaryPrompt, primaryTarget } = params;
  const primaryLabel = TEMPLATE_CATALOG[primaryTemplateId]?.shortLabel || primaryTemplateId;
  const cleanTarget = primaryTarget.trim();
  const cleanPrompt = primaryPrompt.trim();
  const shortSummary =
    cleanPrompt.length > 220 ? `${cleanPrompt.slice(0, 220)}…` : cleanPrompt;

  if (followUpTemplateId === "SHEET_ROW") {
    return {
      target: "Evidence_DOME_CORE",
      prompt: `Navazující záznam do evidence k akci (${primaryLabel}${
        cleanTarget ? ` · ${cleanTarget}` : ""
      }): ${shortSummary}`,
    };
  }

  if (followUpTemplateId === "TASK_ITEM") {
    return {
      target: cleanTarget
        ? `Navazující krok: ${cleanTarget}`
        : `Navazující úkol (${primaryLabel})`,
      prompt: `Zkontrolovat a dokončit návaznost na připravený návrh (${primaryLabel}${
        cleanTarget ? ` · ${cleanTarget}` : ""
      }). Východiska: ${shortSummary}`,
    };
  }

  if (followUpTemplateId === "CALENDAR_EVENT") {
    return {
      target: cleanTarget
        ? `Termín: ${cleanTarget}`
        : `Navazující termín (${primaryLabel})`,
      prompt: `Navazující termín v kalendáři k akci (${primaryLabel}${
        cleanTarget ? ` · ${cleanTarget}` : ""
      }): ${shortSummary}`,
    };
  }

  return {
    target: cleanTarget,
    prompt: cleanPrompt,
  };
}

export interface RouteDetectionResult {
  templateId: TemplateId;
  reason: string;
  matchedKeywords: string[];
}

export function detectTemplate(text: string): RouteDetectionResult {
  const t = text.toLowerCase();

  const colabMatches = t.match(/colab|\.ipynb|jupyter|notebook|pandas|matplotlib/g);
  if (colabMatches?.length) {
    return {
      templateId: "GOOGLE_COLAB",
      reason: "Rozpoznán požadavek na Google Colab / Jupyter Notebook (.ipynb).",
      matchedKeywords: Array.from(new Set(colabMatches)).slice(0, 4),
    };
  }

  const gcpMatches = t.match(
    /gcloud|cloud shell|cloud console|gcp|cloud run|iam|artifact registry|\.sh\b/g
  );
  if (gcpMatches?.length) {
    return {
      templateId: "GCP_CONSOLE",
      reason: "Rozpoznán požadavek pro Google Cloud Console / Cloud Shell (gcloud).",
      matchedKeywords: Array.from(new Set(gcpMatches)).slice(0, 4),
    };
  }

  const scriptMatches = t.match(
    /apps script|skript|script|webhook|kód|nasad|automatiz|funkc|\.gs\b/g
  );
  if (scriptMatches?.length) {
    return {
      templateId: "SCRIPT_DEPLOY",
      reason: "Rozpoznán technický požadavek na Apps Script nebo nasazení.",
      matchedKeywords: Array.from(new Set(scriptMatches)).slice(0, 4),
    };
  }

  const excuseMatches = t.match(/omluv|koliz|přelož|náhradní termín|nedostav/g);
  if (excuseMatches?.length) {
    return {
      templateId: "SCHEDULE_EXCUSE",
      reason: "Rozpoznána žádost o omluvu nebo změnu termínu.",
      matchedKeywords: Array.from(new Set(excuseMatches)).slice(0, 4),
    };
  }

  const sheetMatches = t.match(
    /tabulk|sheet|sheets|řádek|zapiš do evidenc|evidence|záznam do tabulky/g
  );
  if (sheetMatches?.length) {
    return {
      templateId: "SHEET_ROW",
      reason: "Rozpoznán požadavek na zápis záznamu do přehledové tabulky.",
      matchedKeywords: Array.from(new Set(sheetMatches)).slice(0, 4),
    };
  }

  const calendarMatches = t.match(
    /kalendář|událost|naplánuj|schůzk|líčení od|termín od/g
  );
  if (calendarMatches?.length) {
    return {
      templateId: "CALENDAR_EVENT",
      reason: "Rozpoznán požadavek na vytvoření události nebo termínu v kalendáři.",
      matchedKeywords: Array.from(new Set(calendarMatches)).slice(0, 4),
    };
  }

  const taskMatches = t.match(/úkol|todo|připomeň|připomínk|hlídat lhůtu|nejpozději do/g);
  if (taskMatches?.length) {
    return {
      templateId: "TASK_ITEM",
      reason: "Rozpoznán požadavek na založení úkolu nebo hlídané lhůty.",
      matchedKeywords: Array.from(new Set(taskMatches)).slice(0, 4),
    };
  }

  const filingMatches = t.match(
    /stížnost|odvolání|prohlášení|vyjádření|doplnění|podání|soud|úřad|přestup/g
  );
  if (filingMatches?.length) {
    return {
      templateId: "OFFICIAL_FILING",
      reason: "Rozpoznán formální úkon vůči soudu nebo správnímu orgánu.",
      matchedKeywords: Array.from(new Set(filingMatches)).slice(0, 4),
    };
  }

  const legalMatches = t.match(
    /právní|analýz|lhůt|rizik|ustanoven|zákon|judikat|obhajob/g
  );
  if (legalMatches?.length) {
    return {
      templateId: "LEGAL_ANALYSIS",
      reason: "Rozpoznán požadavek na právní rozbor a vyhodnocení rizik.",
      matchedKeywords: Array.from(new Set(legalMatches)).slice(0, 4),
    };
  }

  const customMatches = t.match(/github|yaml|markdown|\.md\b|endpoint|vlastní cíl|konfigurac/g);
  if (customMatches?.length) {
    return {
      templateId: "CUSTOM_TARGET",
      reason: "Rozpoznán vlastní cíl nebo externí konfigurační/dokumentový výstup.",
      matchedKeywords: Array.from(new Set(customMatches)).slice(0, 4),
    };
  }

  return {
    templateId: "EMAIL_OUT",
    reason: "Výchozí směrování na návrh e-mailové zprávy.",
    matchedKeywords: [],
  };
}

export function resolveOutputTargetMeta(
  templateId: TemplateId,
  target: string,
  customOutputType?: CustomOutputType
): {
  actionType: ActionType;
  targetKind: TargetKind;
  fileExtension: string;
  normalizedTarget: string;
} {
  const tpl = TEMPLATE_CATALOG[templateId];
  const trimmedTarget = target.trim();

  if (templateId === "GOOGLE_COLAB") {
    const base = trimmedTarget || "dome_notebook.ipynb";
    const normalized = base.toLowerCase().endsWith(".ipynb")
      ? base
      : `${base.replace(/\.[^.]+$/, "")}.ipynb`;
    return {
      actionType: "DEPLOY_COLAB",
      targetKind: "COLAB",
      fileExtension: ".ipynb",
      normalizedTarget: normalized,
    };
  }

  if (templateId === "GCP_CONSOLE") {
    const extMatch = trimmedTarget.match(/\.(sh|yaml|yml|json)$/i);
    const fileExtension = extMatch ? extMatch[0].toLowerCase() : ".sh";
    return {
      actionType: "DEPLOY_GCP_SCRIPT",
      targetKind: "GCP",
      fileExtension,
      normalizedTarget: trimmedTarget || `cloud-shell-task${fileExtension}`,
    };
  }

  if (templateId === "CUSTOM_TARGET") {
    const outSpec =
      CUSTOM_OUTPUT_OPTIONS.find((o) => o.id === customOutputType) ||
      CUSTOM_OUTPUT_OPTIONS[2]; // document
    const extMatch = trimmedTarget.match(/\.[a-zA-Z0-9]{1,8}$/);
    const fileExtension = extMatch ? extMatch[0].toLowerCase() : outSpec.defaultExtension;
    return {
      actionType: outSpec.actionType,
      targetKind: "OTHER",
      fileExtension,
      normalizedTarget: trimmedTarget || `vlastni_vystup${fileExtension}`,
    };
  }

  if (templateId === "SCRIPT_DEPLOY") {
    const extMatch = trimmedTarget.match(/\.(gs|js|ts|py)$/i);
    const fileExtension = extMatch ? extMatch[0].toLowerCase() : ".gs";
    return {
      actionType: tpl.actionType,
      targetKind: "APPS_SCRIPT",
      fileExtension,
      normalizedTarget: trimmedTarget || "domeActionScript.gs",
    };
  }

  return {
    actionType: tpl.actionType,
    targetKind: tpl.targetKind,
    fileExtension: tpl.defaultExtension,
    normalizedTarget: trimmedTarget || "Neurčený cíl",
  };
}

export function parseColabNotebook(rawPayload: string): ColabNotebook | null {
  try {
    const parsed = JSON.parse(rawPayload);
    if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as ColabNotebook).cells)
    ) {
      return parsed as ColabNotebook;
    }
    return null;
  } catch {
    return null;
  }
}

export function runPreflightCheck(
  templateId: TemplateId,
  content: string,
  target: string
): PreflightResult {
  const combined = `${target}\n${content}`;
  const hasSpZn =
    /(sp\.\s*zn\.|č\.\s*j\.|\b\d+\s+[A-Z]{1,3}\s+\d+\/\d{4}\b|\bSZ\s+[A-Z0-9\/-]+\b|\b\d{3,6}-\d{2}-[A-Z]\b)/i.test(
      combined
    );
  const hasDate = /\b\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/.test(
    combined
  );
  const hasTime = /\b\d{1,2}:\d{2}\b/.test(combined);
  const hasEmail = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(
    combined
  );
  const hasTarget = target.trim().length > 0;
  const hasSubstantiveBody = content.trim().length >= 12;

  const checks: PreflightCheckItem[] = [];

  switch (templateId) {
    case "SCRIPT_DEPLOY":
      checks.push(
        {
          label: "Název cílového skriptu / souboru (.gs)",
          ok: hasTarget,
          hint: "název cílového skriptu / souboru (např. inboxRouter.gs)",
        },
        {
          label: "Zadání nebo obsah kódu",
          ok: hasSubstantiveBody,
          hint: "dostatečný popis nebo zdrojový kód skriptu",
        }
      );
      break;

    case "GOOGLE_COLAB": {
      const looksLikeJson = content.trim().startsWith("{");
      const notebookValid = looksLikeJson ? Boolean(parseColabNotebook(content)) : true;
      checks.push(
        {
          label: "Název notebooku (.ipynb)",
          ok: hasTarget,
          hint: "název cílového notebooku končící na .ipynb",
        },
        {
          label: "Zadání nebo platná struktura buněk (.ipynb)",
          ok: hasSubstantiveBody && notebookValid,
          hint: notebookValid
            ? "popis úlohy nebo kód pro notebook"
            : "neplatná JSON struktura Jupyter notebooku (.ipynb)",
        }
      );
      break;
    }

    case "GCP_CONSOLE": {
      const hasProjectId =
        /(?:--project[=\s]+|PROJECT_ID=)(?!\[DOPLNIT)[a-z][a-z0-9-]{4,}/i.test(
          combined
        ) || /\b[a-z][a-z0-9-]{5,}-\d{3,}\b/.test(combined);
      const hasRegionOrZone =
        /(?:europe-|us-|asia-)[a-z0-9-]+/i.test(combined);
      checks.push(
        {
          label: "Název skriptu / konfigurace (cíl)",
          ok: hasTarget,
          hint: "název cílového skriptu (např. deploy-cloudrun.sh)",
        },
        {
          label: "ID projektu GCP (PROJECT_ID)",
          ok: hasProjectId,
          hint: "konkrétní GCP PROJECT_ID (bez vymýšlení — jinak označeno k doplnění)",
        },
        {
          label: "Region nebo zóna GCP",
          ok: hasRegionOrZone,
          hint: "např. europe-west1 nebo europe-central2",
        }
      );
      break;
    }

    case "CUSTOM_TARGET":
      checks.push(
        {
          label: "Vlastní cíl (soubor / repozitář / endpoint)",
          ok: hasTarget,
          hint: "název cílového souboru, endpointu nebo dokumentu",
        },
        {
          label: "Obsah nebo zadání výstupu",
          ok: hasSubstantiveBody,
          hint: "věcné zadání pro zvolený typ výstupu",
        }
      );
      break;

    case "OFFICIAL_FILING":
      checks.push(
        {
          label: "Spisová značka / č. j.",
          ok: hasSpZn,
          hint: "spisová značka nebo číslo jednací (sp. zn. / č. j.)",
        },
        {
          label: "Adresát nebo označení věci (cíl)",
          ok: hasTarget,
          hint: "adresát podání nebo název věci v poli Cíl",
        },
        {
          label: "Skutkové okolnosti / text podání",
          ok: hasSubstantiveBody,
          hint: "popis skutkových okolností a důvodů podání",
        }
      );
      break;

    case "SCHEDULE_EXCUSE":
      checks.push(
        {
          label: "Datum jednání",
          ok: hasDate,
          hint: "přesné datum jednání (např. 6. 1. 2027)",
        },
        {
          label: "Čas jednání",
          ok: hasTime,
          hint: "přesný čas jednání (např. 09:45)",
        },
        {
          label: "Spisová značka / č. j.",
          ok: hasSpZn,
          hint: "spisová značka nebo číslo jednací",
        },
        {
          label: "Důvod omluvy",
          ok: hasSubstantiveBody,
          hint: "konkrétní důvod omluvy",
        }
      );
      break;

    case "LEGAL_ANALYSIS":
      checks.push(
        {
          label: "Předmět nebo spis k posouzení (cíl)",
          ok: hasTarget,
          hint: "označení věci nebo spisu v poli Cíl",
        },
        {
          label: "Vstupní fakta nebo dotaz",
          ok: hasSubstantiveBody,
          hint: "konkrétní fakta, částky nebo otázky k právnímu rozboru",
        }
      );
      break;

    case "EMAIL_OUT":
      checks.push(
        {
          label: "E-mail příjemce",
          ok: hasEmail,
          hint: "e-mailová adresa příjemce (např. podatelna@urad.cz)",
        },
        {
          label: "Předmět nebo adresát (cíl)",
          ok: hasTarget,
          hint: "předmět zprávy nebo příjemce",
        }
      );
      break;

    case "CALENDAR_EVENT":
      checks.push(
        {
          label: "Název události (cíl)",
          ok: hasTarget,
          hint: "název události nebo termínu",
        },
        {
          label: "Datum události",
          ok: hasDate,
          hint: "datum události (např. 6. 1. 2027)",
        },
        {
          label: "Čas začátku / konce",
          ok: hasTime,
          hint: "čas začátku (a případně konce, např. 10:00–11:30)",
        }
      );
      break;

    case "TASK_ITEM":
      checks.push(
        {
          label: "Název úkolu / lhůty (cíl)",
          ok: hasTarget,
          hint: "stručný název úkolu",
        },
        {
          label: "Termín splnění (datum)",
          ok: hasDate,
          hint: "datum termínu nebo lhůty (např. 18. 12. 2026)",
        }
      );
      break;

    case "SHEET_ROW":
      checks.push(
        {
          label: "Název tabulky / listu (cíl)",
          ok: hasTarget,
          hint: "název cílového listu nebo evidence (např. Evidence_Podani)",
        },
        {
          label: "Hodnoty záznamu",
          ok: hasSubstantiveBody,
          hint: "věcné údaje pro zapsání do řádku",
        }
      );
      break;
  }

  const missingFields = checks
    .filter((c) => !c.ok)
    .map((c) => c.hint || c.label);

  return {
    checks,
    missingFields,
    passedCount: checks.filter((c) => c.ok).length,
    totalCount: checks.length,
  };
}

export function extractVerifiedFacts(
  prompt: string,
  target: string,
  profile: UserProfile
): string[] {
  const combined = `${target}\n${prompt}`;
  const facts: string[] = [];

  if (profile.name.trim()) {
    facts.push(
      `Identita podatele z profilu: ${profile.name.trim()}${
        profile.ds.trim() ? ` (ID DS: ${profile.ds.trim()})` : ""
      }`
    );
  }

  if (target.trim()) {
    facts.push(`Zadaný cíl / označení: ${target.trim()}`);
  }

  const emailMatches = combined.match(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g
  );
  if (emailMatches?.length) {
    facts.push(
      `E-mail ze zadání: ${Array.from(new Set(emailMatches)).join(", ")}`
    );
  }

  const spZnMatches = combined.match(
    /(?:sp\.\s*zn\.\s*[A-Z0-9\/-]+(?:\s+[A-Z0-9\/-]+)?|\b\d+\s+[A-Z]{1,3}\s+\d+\/\d{4}\b|\bSZ\s+[A-Z0-9\/-]+\b|\b\d{3,6}-\d{2}-[A-Z]\b)/gi
  );
  if (spZnMatches?.length) {
    facts.push(
      `Zachycená označení spisu ze zadání: ${Array.from(
        new Set(spZnMatches)
      ).join(", ")}`
    );
  }

  const dateMatches = combined.match(
    /\b\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g
  );
  if (dateMatches?.length) {
    facts.push(
      `Datum uvedené v zadání: ${Array.from(new Set(dateMatches)).join(", ")}`
    );
  }

  const timeMatches = combined.match(/\b\d{1,2}:\d{2}\b/g);
  if (timeMatches?.length) {
    facts.push(
      `Čas uvedený v zadání: ${Array.from(new Set(timeMatches)).join(", ")}`
    );
  }

  const amountMatches = combined.match(
    /\b\d[\d\s]{0,12}\s*(?:Kč|CZK|EUR|€|%)\b/gi
  );
  if (amountMatches?.length) {
    facts.push(
      `Číselné hodnoty ze zadání: ${Array.from(
        new Set(amountMatches.map((m) => m.trim()))
      ).join(", ")}`
    );
  }

  const regionMatches = combined.match(/\b(?:europe|us|asia)-[a-z0-9-]+\b/gi);
  if (regionMatches?.length) {
    facts.push(
      `Region GCP ze zadání: ${Array.from(new Set(regionMatches)).join(", ")}`
    );
  }

  return facts;
}

export interface GeneratedDraft {
  title: string;
  summary: string;
  target: string;
  actionType: ActionType;
  targetKind: TargetKind;
  fileExtension: string;
  customOutputType?: CustomOutputType;
  verifiedFacts: string[];
  legalOrProcessNotes: string[];
  missingFields: string[];
  preflightChecks: PreflightCheckItem[];
  preflight: PreflightResult;
  meta: ActionMeta;
  payload: string;
}

function extractFirstDate(text: string): string | null {
  const m = text.match(/\b\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/);
  return m ? m[0].trim() : null;
}

function extractTimes(text: string): string[] {
  const m = text.match(/\b\d{1,2}:\d{2}\b/g);
  return m ? Array.from(new Set(m)) : [];
}

function extractFirstEmail(text: string): string | null {
  const m = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return m ? m[0].trim() : null;
}

function extractFirstSpZn(text: string): string | null {
  const m = text.match(
    /(?:sp\.\s*zn\.\s*[A-Z0-9\/-]+(?:\s+[A-Z0-9\/-]+)?|\b\d+\s+[A-Z]{1,3}\s+\d+\/\d{4}\b|\bSZ\s+[A-Z0-9\/-]+\b|\b\d{3,6}-\d{2}-[A-Z]\b)/i
  );
  return m ? m[0].trim() : null;
}

function toNotebookLines(text: string): string[] {
  const lines = text.split("\n");
  return lines.map((line, i) => (i < lines.length - 1 ? `${line}\n` : line));
}

function parseCsOrIsoDateToIsoDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const csMatch = dateStr.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})$/);
  if (!csMatch) return null;
  const day = Number(csMatch[1]);
  const month = Number(csMatch[2]);
  const year = Number(csMatch[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function buildIsoDateTime(dateIso: string | null, timeStr?: string): string | undefined {
  if (!dateIso || !timeStr) return undefined;
  const tm = timeStr.match(/^(\d{1,2}):(\d{2})$/);
  if (!tm) return undefined;
  const hh = Number(tm[1]);
  const mm = Number(tm[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return undefined;
  return `${dateIso}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:00`;
}

export function buildActionMeta(params: {
  templateId: TemplateId;
  actionType: ActionType;
  title: string;
  target: string;
  prompt: string;
  profile: UserProfile;
  customOutputType?: CustomOutputType;
}): ActionMeta {
  const { templateId, actionType, title, target, prompt, profile, customOutputType } = params;
  const combined = `${target}\n${prompt}`;
  const foundDate = extractFirstDate(combined);
  const dateIso = parseCsOrIsoDateToIsoDate(foundDate);
  const foundTimes = extractTimes(combined);
  const foundEmail = extractFirstEmail(combined);
  const foundSpZn = extractFirstSpZn(combined);

  const base: ActionMeta = {
    title,
    templateId,
    ...(customOutputType ? { customOutputType } : {}),
    profile,
  };

  if (actionType === "SEND_EMAIL") {
    const subjectClean = foundEmail
      ? target.replace(foundEmail, "").replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim() || target
      : target;
    return {
      ...base,
      subject: subjectClean,
    };
  }

  if (actionType === "CREATE_CALENDAR_EVENT") {
    return {
      ...base,
      eventTitle: target,
      description: prompt,
      ...(buildIsoDateTime(dateIso, foundTimes[0])
        ? { startIso: buildIsoDateTime(dateIso, foundTimes[0]) }
        : {}),
      ...(buildIsoDateTime(dateIso, foundTimes[1])
        ? { endIso: buildIsoDateTime(dateIso, foundTimes[1]) }
        : {}),
    };
  }

  if (actionType === "CREATE_TASK") {
    return {
      ...base,
      description: prompt,
      ...(dateIso ? { dueRfc3339: `${dateIso}T23:59:59Z` } : {}),
    };
  }

  if (actionType === "APPEND_SHEET_ROW") {
    return {
      ...base,
      rowValues: [
        new Date().toLocaleDateString("cs-CZ"),
        foundDate || "",
        foundSpZn || "",
        profile.name || "",
        prompt,
        "KE_SCHVÁLENÍ_ZAPISU",
      ],
    };
  }

  return base;
}

export function buildColabNotebookJson(params: {
  title: string;
  prompt: string;
  author: string;
}): string {
  const notebook: ColabNotebook = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: {
        provenance: [],
        name: params.title,
      },
      kernelspec: {
        display_name: "Python 3",
        name: "python3",
      },
      language_info: {
        name: "python",
      },
    },
    cells: [
      {
        cell_type: "markdown",
        metadata: {},
        source: toNotebookLines(
          `# ${params.title}\n\nPřipraveno v DOME CORE (${new Date().toLocaleDateString("cs-CZ")}) · Autor: ${params.author}\n\n**Zadání:** ${params.prompt}`
        ),
      },
      {
        cell_type: "code",
        metadata: {},
        execution_count: null,
        outputs: [],
        source: toNotebookLines(
          `# Základní importy a kontrola prostředí\nimport json\nfrom datetime import datetime, timezone\n\nprint("Spuštěno v Google Colab:", datetime.now(timezone.utc).isoformat())`
        ),
      },
      {
        cell_type: "code",
        metadata: {},
        execution_count: null,
        outputs: [],
        source: toNotebookLines(
          `# Hlavní pracovní buňka — uprav vstupní cestu před spuštěním\nINPUT_FILE = "[DOPLNIT_CESTU_K_SOUBORU]"\n\n# Zadání:\n# ${params.prompt.replace(/\n/g, "\n# ")}\n\nprint("Připraveno ke zpracování:", INPUT_FILE)`
        ),
      },
    ],
  };

  return JSON.stringify(notebook, null, 2);
}

export function buildLocalDraft(
  templateId: TemplateId,
  prompt: string,
  target: string,
  profile: UserProfile,
  customOutputType?: CustomOutputType
): GeneratedDraft {
  const cleanPrompt = prompt.trim();
  const combined = `${target}\n${cleanPrompt}`;
  const resolved = resolveOutputTargetMeta(templateId, target, customOutputType);
  const preflight = runPreflightCheck(templateId, cleanPrompt, target);
  const verifiedFacts = extractVerifiedFacts(cleanPrompt, target, profile);
  const todayCs = new Date().toLocaleDateString("cs-CZ");

  const foundDate = extractFirstDate(combined);
  const foundTimes = extractTimes(combined);
  const foundEmail = extractFirstEmail(combined);
  const foundSpZn = extractFirstSpZn(combined);

  if (templateId === "GOOGLE_COLAB") {
    const safeName = resolved.normalizedTarget.replace(/[^a-zA-Z0-9_.-]/g, "_");
    const finalName = safeName.toLowerCase().endsWith(".ipynb")
      ? safeName
      : `${safeName}.ipynb`;

    const title = `Colab notebook: ${finalName}`;
    return {
      title,
      target: finalName,
      actionType: resolved.actionType,
      targetKind: "COLAB",
      fileExtension: ".ipynb",
      summary: `Platný Jupyter Notebook (.ipynb) s buňkami markdown a code pro: ${cleanPrompt.slice(0, 100)}${
        cleanPrompt.length > 100 ? "…" : ""
      }`,
      verifiedFacts,
      legalOrProcessNotes: [
        "Notebook je uložen jako validní JSON (nbformat 4.5). Ve schvalovací kartě lze zkontrolovat jednotlivé buňky.",
        "Před spuštěním v Google Colab doplň reálnou cestu ke vstupním datům (INPUT_FILE).",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: resolved.actionType,
        title,
        target: finalName,
        prompt: cleanPrompt,
        profile,
      }),
      payload: buildColabNotebookJson({
        title: finalName,
        prompt: cleanPrompt,
        author: profile.name || "Uživatel",
      }),
    };
  }

  if (templateId === "GCP_CONSOLE") {
    const safeName = resolved.normalizedTarget.replace(/[^a-zA-Z0-9_.-]/g, "_");
    const regionMatch = combined.match(/\b(?:europe|us|asia)-[a-z0-9-]+\b/i);
    const explicitProjectMatch = combined.match(
      /(?:--project[=\s]+|PROJECT_ID=)(?!\[DOPLNIT)([a-z][a-z0-9-]{4,})/i
    );
    const patternProjectMatch = combined.match(/\b[a-z][a-z0-9-]{5,}-\d{3,}\b/);
    const regionVal = regionMatch ? regionMatch[0] : "[DOPLNIT_REGION]";
    const projectVal = explicitProjectMatch
      ? explicitProjectMatch[1]
      : patternProjectMatch
        ? patternProjectMatch[0]
        : "[DOPLNIT_PROJECT_ID]";

    const title = `GCP Cloud Shell: ${safeName}`;
    return {
      title,
      target: safeName,
      actionType: "DEPLOY_GCP_SCRIPT",
      targetKind: "GCP",
      fileExtension: resolved.fileExtension,
      summary:
        "Skript s gcloud příkazy pro Google Cloud Console / Cloud Shell s vyznačenými proměnnými a IAM oprávněními.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Požadovaná IAM oprávnění k ověření před spuštěním: roles/viewer (čtení), případně roles/run.developer nebo roles/iam.serviceAccountUser.",
        "Nikdy neukládej tajné klíče ani tokeny přímo do bash skriptu — používej Secret Manager nebo aktivní gcloud auth login.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "DEPLOY_GCP_SCRIPT",
        title,
        target: safeName,
        prompt: cleanPrompt,
        profile,
      }),
      payload: `#!/usr/bin/env bash
set -euo pipefail

# Soubor: ${safeName}
# Autor: ${profile.name || "[DOPLNIT JMÉNO]"}
# Připraveno: ${new Date().toLocaleString("cs-CZ")}
# Zadání: ${cleanPrompt.replace(/\n/g, " ")}

PROJECT_ID="${projectVal}"
REGION="${regionVal}"

if [[ "$PROJECT_ID" == *"[DOPLNIT"* ]]; then
  echo "CHYBA: Doplň platné PROJECT_ID před spuštěním v Cloud Shell." >&2
  exit 1
fi

gcloud config set project "$PROJECT_ID"
gcloud config set run/region "$REGION"

# Kontrola aktivního účtu a oprávnění
gcloud auth list
gcloud projects get-iam-policy "$PROJECT_ID" --format="table(bindings.role)"

# TODO: Doplnit nebo ověřit konkrétní gcloud kroky podle zadání:
# gcloud run services list --region="$REGION"
`,
    };
  }

  if (templateId === "CUSTOM_TARGET") {
    const outType = customOutputType || "document";
    const cleanTarget = resolved.normalizedTarget;

    if (outType === "email") {
      const emailDraft = buildLocalDraft("EMAIL_OUT", prompt, target, profile);
      return {
        ...emailDraft,
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
      };
    }
    if (outType === "calendar") {
      const calDraft = buildLocalDraft("CALENDAR_EVENT", prompt, target, profile);
      return {
        ...calDraft,
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
      };
    }
    if (outType === "task") {
      const taskDraft = buildLocalDraft("TASK_ITEM", prompt, target, profile);
      return {
        ...taskDraft,
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
      };
    }
    if (outType === "sheet") {
      const sheetDraft = buildLocalDraft("SHEET_ROW", prompt, target, profile);
      return {
        ...sheetDraft,
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
      };
    }

    if (outType === "config") {
      const title = `Konfigurace: ${cleanTarget}`;
      return {
        title,
        target: cleanTarget,
        actionType: "DEPLOY_CONFIG",
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
        summary: `Vlastní konfigurační výstup (${resolved.fileExtension}) připravený ke schválení.`,
        verifiedFacts,
        legalOrProcessNotes: [
          "Zkontroluj cílovou cestu nebo název souboru před schválením.",
          "Nikdy nevkládej tajné klíče ani hesla do veřejné konfigurace.",
        ],
        missingFields: preflight.missingFields,
        preflightChecks: preflight.checks,
        preflight,
        meta: buildActionMeta({
          templateId,
          actionType: "DEPLOY_CONFIG",
          title,
          target: cleanTarget,
          prompt: cleanPrompt,
          profile,
          customOutputType: outType,
        }),
        payload: `# Konfigurace: ${cleanTarget}\n# Připraveno: ${todayCs}\n\nmetadata:\n  target: "${cleanTarget}"\n  author: "${profile.name || "[DOPLNIT JMÉNO]"}"\n\nspec:\n  summary: "${cleanPrompt.replace(/"/g, '\\"').replace(/\n/g, " ")}"\n  environment: "[DOPLNIT_PROSTREDI]"\n`,
      };
    }

    if (outType === "script") {
      const title = `Vlastní skript: ${cleanTarget}`;
      return {
        title,
        target: cleanTarget,
        actionType: "DEPLOY_SCRIPT",
        targetKind: "OTHER",
        fileExtension: resolved.fileExtension,
        customOutputType: outType,
        summary: `Vlastní skript (${resolved.fileExtension}) připravený ke schválení a zálohování.`,
        verifiedFacts,
        legalOrProcessNotes: [
          "Před spuštěním zkontroluj oprávnění cílového prostředí a vstupní cesty.",
        ],
        missingFields: preflight.missingFields,
        preflightChecks: preflight.checks,
        preflight,
        meta: buildActionMeta({
          templateId,
          actionType: "DEPLOY_SCRIPT",
          title,
          target: cleanTarget,
          prompt: cleanPrompt,
          profile,
          customOutputType: outType,
        }),
        payload: `// Cíl: ${cleanTarget}\n// Autor: ${profile.name || "[DOPLNIT JMÉNO]"}\n// Připraveno: ${todayCs}\n\n// Zadání: ${cleanPrompt.replace(/\n/g, " ")}\n\nfunction executeCustomTarget() {\n  return {\n    ok: true,\n    target: "${cleanTarget}",\n    timestamp: new Date().toISOString()\n  };\n}\n`,
      };
    }

    // document (default)
    const customDocTitle = `Dokument / podklad: ${cleanTarget}`;
    return {
      title: customDocTitle,
      target: cleanTarget,
      actionType: "SAVE_DOCUMENT",
      targetKind: "OTHER",
      fileExtension: resolved.fileExtension,
      customOutputType: outType,
      summary: `Vlastní textový nebo markdown podklad (${resolved.fileExtension}) pro cíl ${cleanTarget}.`,
      verifiedFacts,
      legalOrProcessNotes: [
        "Ověř správnost cílové cesty (např. repozitář, složka na Disku nebo endpoint).",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "SAVE_DOCUMENT",
        title: customDocTitle,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
        customOutputType: outType,
      }),
      payload: `# ${cleanTarget}\n\n- **Autor:** ${profile.name || "[DOPLNIT JMÉNO]"}\n- **Datum:** ${todayCs}\n\n## Podklad\n${cleanPrompt}\n`,
    };
  }

  if (templateId === "SCRIPT_DEPLOY") {
    const safeName = resolved.normalizedTarget.replace(/[^a-zA-Z0-9_.-]/g, "_");
    const title = `Nasazení skriptu: ${safeName}`;
    return {
      title,
      target: safeName,
      actionType: "DEPLOY_SCRIPT",
      targetKind: "APPS_SCRIPT",
      fileExtension: resolved.fileExtension,
      summary: `Lokálně připravený Apps Script pro: ${cleanPrompt.slice(0, 120)}${
        cleanPrompt.length > 120 ? "…" : ""
      }`,
      verifiedFacts,
      legalOrProcessNotes: [
        "Před schválením ověř názvy složek, oprávnění DriveApp/SpreadsheetApp a cílový soubor.",
        "Po schválení se předchozí verze skriptu uchová pro případný okamžitý rollback.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "DEPLOY_SCRIPT",
        title,
        target: safeName,
        prompt: cleanPrompt,
        profile,
      }),
      payload: `// Soubor: ${safeName}
// Autor: ${profile.name || "[DOPLNIT JMÉNO]"} (DS: ${profile.ds || "[DOPLNIT ID DS]"})
// Připraveno: ${new Date().toLocaleString("cs-CZ")}

function runDomeTask() {
  const startedAt = new Date().toISOString();
  // Zadání: ${cleanPrompt.replace(/\n/g, " ")}
  Logger.log("DOME CORE task started at " + startedAt);

  // TODO: Doplnit konkrétní logiku před nasazením produkčního triggeru
  return {
    ok: true,
    target: "${safeName}",
    startedAt: startedAt
  };
}`,
    };
  }

  if (templateId === "OFFICIAL_FILING") {
    const cleanTarget = target.trim() || "[DOPLNIT ADRESÁTA / VĚC]";
    const title = `Úřední podání – ${cleanTarget}`;
    return {
      title,
      target: cleanTarget,
      actionType: "OFFICIAL_FILING",
      targetKind: "OTHER",
      fileExtension: ".txt",
      summary:
        "Strukturované podání se záhlavím podatele, skutkovými okolnostmi a návrhem (petitem).",
      verifiedFacts,
      legalOrProcessNotes: [
        "Zkontroluj přesnou spisovou značku, datum doručení napadeného rozhodnutí a běh zákonné lhůty.",
        "Nevymýšlej paragrafy, spisové značky ani důkazy, které nejsou podloženy spisovým materiálem.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "OFFICIAL_FILING",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: `Podatel: ${profile.name || "[DOPLNIT JMÉNO]"}
Doručovací adresa: ${profile.address || "[DOPLNIT ADRESU]"}
ID datové schránky: ${profile.ds || "[DOPLNIT ID DS]"} | ${profile.contact || "[DOPLNIT KONTAKT]"}

Adresát / Věc: ${cleanTarget}
Spisová značka / č. j.: ${foundSpZn || "[DOPLNIT SP. ZN. / Č. J.]"}

I. Skutkové okolnosti (pouze doložená východiska)
${cleanPrompt}

II. Právní a procesní rámec (k ověření)
- Ověřit zákonnou lhůtu pro podání a příslušnost orgánu.
- Přiložit listinné důkazy, na které se podání odvolává.

III. Návrh (petit)
Navrhuji, aby příslušný orgán toto podání založil do spisu, posoudil uvedené skutečnosti a rozhodl v souladu se zákonem.

Dne ${todayCs}
${profile.name || "[DOPLNIT PODPIS]"}`,
    };
  }

  if (templateId === "SCHEDULE_EXCUSE") {
    const cleanTarget = target.trim() || "[DOPLNIT ORGÁN / SP. ZN.]";
    const title = `Omluva z jednání – ${cleanTarget}`;
    return {
      title,
      target: cleanTarget,
      actionType: "SCHEDULE_EXCUSE",
      targetKind: "OTHER",
      fileExtension: ".txt",
      summary:
        "Omluva z jednání s identifikací data, času, sp. zn., důvodu a žádostí o náhradní termín.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Omluvu je vhodné doručit datovou schránkou nebo e-mailem co nejdříve před nařízeným termínem.",
        "Přilož listinný doklad prokazující důvod omluvy (např. předvolání ke koliznímu jednání).",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "SCHEDULE_EXCUSE",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: `Věc: Omluva neúčasti na jednání a žádost o náhradní termín

Adresát: ${cleanTarget}
Spisová značka / č. j.: ${foundSpZn || "[DOPLNIT SP. ZN. / Č. J.]"}
Nařízený termín: ${foundDate || "[DOPLNIT DATUM]"} v ${foundTimes[0] || "[DOPLNIT ČAS]"}

Vážený úřade / soude,

omlouvám se ze své neúčasti na výše uvedeném jednání z následujícího důvodu:
${cleanPrompt}

Žádám o zaznamenání této omluvy do spisu a o stanovení náhradního termínu jednání.

S pozdravem

${profile.name || "[DOPLNIT JMÉNO]"}
Adresa: ${profile.address || "[DOPLNIT ADRESU]"}
ID datové schránky: ${profile.ds || "[DOPLNIT ID DS]"}
Kontakt: ${profile.contact || "[DOPLNIT KONTAKT]"}
Dne ${todayCs}`,
    };
  }

  if (templateId === "LEGAL_ANALYSIS") {
    const cleanTarget = target.trim() || "[DOPLNIT VĚC / SPIS]";
    const title = `Právní analýza – ${cleanTarget}`;
    return {
      title,
      target: cleanTarget,
      actionType: "LEGAL_ANALYSIS",
      targetKind: "OTHER",
      fileExtension: ".txt",
      summary:
        "Rozdělení na 1) ověřená fakta, 2) právní/procesní úvahu, 3) rizika, 4) doporučený další krok.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Analýza odděluje doložená fakta od procesních úvah — před podáním ověř aktuální znění předpisů.",
        "Chybějící číselné údaje, spisové značky nebo data doplň pouze ze spisu.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "LEGAL_ANALYSIS",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: `1) OVĚŘENÁ FAKTA
${verifiedFacts.length ? verifiedFacts.map((f) => `- ${f}`).join("\n") : "- [DOPLNIT OVĚŘENÁ FAKTA]"}
Zadání: ${cleanPrompt}

2) PRÁVNÍ / PROCESNÍ ÚVAHA
- Posoudit věcnou a místní příslušnost orgánu, včasnost lhůt a procesní podmínky.
- Ověřit zákonné požadavky pro uplatněný nárok nebo procesní obranu.

3) RIZIKA
- Zmeškání propadné lhůty nebo neúplné doložení tvrzených skutečností.
- Záměna spisové značky, nejasný petit či chybějící přílohy.

4) DOPORUČENÝ DALŠÍ KROK
- Doplnit chybějící údaje: ${
        preflight.missingFields.length
          ? preflight.missingFields.join(", ")
          : "zkontrolovat podklady a přílohy"
      }.
- Připravit následné formální podání v šabloně OFFICIAL_FILING nebo úkol v TASK_ITEM.`,
    };
  }

  if (templateId === "CALENDAR_EVENT") {
    const cleanTarget = target.trim() || "[DOPLNIT NÁZEV UDÁLOSTI]";
    const title = `Událost v kalendáři: ${cleanTarget}`;
    const eventObj = {
      title: cleanTarget,
      date: foundDate || "[DOPLNIT DATUM]",
      startTime: foundTimes[0] || "[DOPLNIT ČAS ZAČÁTKU]",
      endTime: foundTimes[1] || "[DOPLNIT ČAS KONCE]",
      caseRef: foundSpZn || "",
      description: cleanPrompt,
      owner: profile.name || "[DOPLNIT JMÉNO]",
    };

    return {
      title,
      target: cleanTarget,
      actionType: "CREATE_CALENDAR_EVENT",
      targetKind: "CALENDAR",
      fileExtension: ".json",
      summary:
        "Strukturovaný návrh události / termínu pro Google Kalendář přes webhook.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Zkontroluj přesné datum, čas začátku a konce před zapsáním do kalendáře.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "CREATE_CALENDAR_EVENT",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: JSON.stringify(eventObj, null, 2),
    };
  }

  if (templateId === "TASK_ITEM") {
    const cleanTarget = target.trim() || "[DOPLNIT NÁZEV ÚKOLU]";
    const title = `Úkol / lhůta: ${cleanTarget}`;
    const taskObj = {
      title: cleanTarget,
      dueDate: foundDate || "[DOPLNIT TERMÍN SPLNĚNÍ]",
      dueTime: foundTimes[0] || "",
      caseRef: foundSpZn || "",
      notes: cleanPrompt,
      assignee: profile.name || "[DOPLNIT JMÉNO]",
    };

    return {
      title,
      target: cleanTarget,
      actionType: "CREATE_TASK",
      targetKind: "TASK",
      fileExtension: ".json",
      summary: "Strukturovaný návrh úkolu nebo hlídané procesní lhůty.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Ověř nejzazší datum splnění a případnou návaznost na datovou schránku.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "CREATE_TASK",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: JSON.stringify(taskObj, null, 2),
    };
  }

  if (templateId === "SHEET_ROW") {
    const cleanTarget = target.trim() || "Evidence_Zaznamu";
    const title = `Zápis do tabulky: ${cleanTarget}`;
    const rowObj = {
      sheetName: cleanTarget,
      recordedAt: todayCs,
      eventDate: foundDate || "[DOPLNIT DATUM, POKUD JE VYŽADOVÁNO]",
      caseRef: foundSpZn || "",
      actor: profile.name || "[DOPLNIT JMÉNO]",
      summary: cleanPrompt,
      status: "KE_SCHVÁLENÍ_ZAPISU",
    };

    return {
      title,
      target: cleanTarget,
      actionType: "APPEND_SHEET_ROW",
      targetKind: "SHEET",
      fileExtension: ".json",
      summary: "Strukturovaný záznam připravený k přidání řádku do tabulky.",
      verifiedFacts,
      legalOrProcessNotes: [
        "Ověř název cílového listu v tabulce (sheetName) před schválením zápisu.",
      ],
      missingFields: preflight.missingFields,
      preflightChecks: preflight.checks,
      preflight,
      meta: buildActionMeta({
        templateId,
        actionType: "APPEND_SHEET_ROW",
        title,
        target: cleanTarget,
        prompt: cleanPrompt,
        profile,
      }),
      payload: JSON.stringify(rowObj, null, 2),
    };
  }

  // EMAIL_OUT -> SEND_EMAIL
  const cleanTarget = target.trim() || "[DOPLNIT PŘEDMĚT E-MAILU]";
  const subjectClean = foundEmail
    ? cleanTarget.replace(foundEmail, "").replace(/^\s*\|\s*|\s*\|\s*$/g, "").trim() ||
      cleanTarget
    : cleanTarget;
  const emailTitle = `Návrh e-mailu – ${subjectClean}`;

  return {
    title: emailTitle,
    target: cleanTarget,
    actionType: "SEND_EMAIL",
    targetKind: "EMAIL",
    fileExtension: ".txt",
    summary: "Návrh e-mailu s příjemcem, předmětem a tělem zprávy.",
    verifiedFacts,
    legalOrProcessNotes: [
      "Před schválením ověř e-mailovou adresu příjemce a případné přílohy.",
    ],
    missingFields: preflight.missingFields,
    preflightChecks: preflight.checks,
    preflight,
    meta: buildActionMeta({
      templateId,
      actionType: "SEND_EMAIL",
      title: emailTitle,
      target: cleanTarget,
      prompt: cleanPrompt,
      profile,
    }),
    payload: `Příjemce: ${foundEmail || "[DOPLNIT E-MAIL PŘÍJEMCE]"}
Předmět: ${subjectClean}

Dobrý den,

${cleanPrompt}

S pozdravem
${profile.name || "[DOPLNIT JMÉNO]"}
${profile.contact || "[DOPLNIT KONTAKT]"}
ID DS: ${profile.ds || "[DOPLNIT ID DS]"}`,
  };
}
