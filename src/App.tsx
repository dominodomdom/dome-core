import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  Info,
  PenLine,
  SlidersHorizontal,
  Webhook,
  X,
} from "lucide-react";
import type {
  AppTab,
  CustomOutputType,
  DeployedItem,
  DomeCoreState,
  InboxAlertItem,
  LogEntry,
  QueueItem,
  TemplateId,
  TemplateSelection,
  UserProfile,
  WebhookDispatchOutcome,
} from "./types";
import {
  createDefaultState,
  formatNowCs,
  loadState,
  normalizeState,
  saveState,
} from "./lib/storage";
import {
  buildFollowUpPromptAndTarget,
  detectTemplate,
  parseColabNotebook,
  runPreflightCheck,
} from "./lib/templates";
import {
  dispatchToWebhook,
  fetchCapabilities,
  fetchInboxAlertsFromWebhook,
  generateDraft,
} from "./lib/dispatch";
import { PrepareView } from "./components/PrepareView";
import { QueueView } from "./components/QueueView";
import { DeployedView } from "./components/DeployedView";
import { SettingsView } from "./components/SettingsView";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { PWAInstallButton } from "./components/PWAInstallButton";

interface ToastMessage {
  id: number;
  tone: "info" | "success" | "warn" | "error";
  text: string;
}

const TAB_META: Record<AppTab, { title: string; subtitle: string }> = {
  prepare: {
    title: "Zadání",
    subtitle: "Připrav skript, Colab notebook, Cloud Shell nebo podání ke schválení.",
  },
  queue: {
    title: "Ke schválení",
    subtitle: "Zkontroluj fakta, buňky či náležitosti a schval před nasazením.",
  },
  deployed: {
    title: "Nasazeno & Log",
    subtitle: "Přehled nasazených akcí, odpovědí webhooku, záloh a historie.",
  },
  settings: {
    title: "Profil & Webhook",
    subtitle: "Konfigurace Apps Script webhooku, identity podatele a zálohy dat.",
  },
};

export default function App() {
  const [state, setState] = useState<DomeCoreState>(() => loadState());
  const [activeTab, setActiveTab] = useState<AppTab>("prepare");
  const [geminiAvailable, setGeminiAvailable] = useState(false);

  // Prepare form state
  const [prompt, setPrompt] = useState("");
  const [target, setTarget] = useState("");
  const [selectedTemplate, setSelectedTemplate] =
    useState<TemplateSelection>("AUTO");
  const [customOutputType, setCustomOutputType] =
    useState<CustomOutputType>("document");
  const [bundleFollowUps, setBundleFollowUps] = useState<TemplateId[]>([]);
  const [isPreparing, setIsPreparing] = useState(false);

  // Action states
  const [deployingId, setDeployingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [isSyncingInbox, setIsSyncingInbox] = useState(false);
  const [lastPingOutcome, setLastPingOutcome] =
    useState<WebhookDispatchOutcome | null>(null);

  // Confirm & Toast
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [rejectTarget, setRejectTarget] = useState<QueueItem | null>(null);
  const [resetDialogOpen, setResetDialogOpen] = useState(false);

  useEffect(() => {
    fetchCapabilities().then((caps) => {
      setGeminiAvailable(caps.geminiAvailable);
    });
  }, []);

  useEffect(() => {
    const ok = saveState(state);
    if (!ok) {
      showToast(
        "warn",
        "Úložiště prohlížeče je plné. Exportuj zálohu JSON a promaž starší logy."
      );
    }
  }, [state]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (tone: ToastMessage["tone"], text: string) => {
    setToast({ id: Date.now(), tone, text });
  };

  const makeLog = (level: LogEntry["level"], text: string): LogEntry => ({
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    time: formatNowCs(),
    level,
    text,
  });

  const webhookConfigured = Boolean(state.webhookUrl.trim());
  const pendingCount = state.queue.length;
  const webhookErrorCount = useMemo(
    () => state.deployed.filter((d) => d.status === "WEBHOOK_ERROR").length,
    [state.deployed]
  );
  const currentMeta = TAB_META[activeTab];

  const handleToggleBundleFollowUp = (templateId: TemplateId) => {
    setBundleFollowUps((prev) =>
      prev.includes(templateId)
        ? prev.filter((id) => id !== templateId)
        : [...prev, templateId]
    );
  };

  const handlePrepare = async () => {
    if (!prompt.trim()) {
      showToast("warn", "Nejdřív napiš, co chceš připravit.");
      return;
    }

    const templateId =
      selectedTemplate === "AUTO"
        ? detectTemplate(`${prompt} ${target}`).templateId
        : selectedTemplate;

    const activeFollowUps = bundleFollowUps.filter((fid) => fid !== templateId);

    setIsPreparing(true);
    try {
      const useGemini = geminiAvailable && state.preferAiMode;
      const result = await generateDraft({
        templateId,
        prompt,
        target,
        profile: state.profile,
        useGemini,
        customOutputType:
          templateId === "CUSTOM_TARGET" ? customOutputType : undefined,
      });

      const baseTimestamp = Date.now();
      const createdAt = formatNowCs();
      const bundleId =
        activeFollowUps.length > 0 ? `BND-${baseTimestamp}` : undefined;

      const primaryItem: QueueItem = {
        ...result.item,
        id: `APR-${baseTimestamp}`,
        createdAt,
        meta: {
          ...(result.item.meta ?? {}),
          ...(bundleId ? { bundleId, bundleStep: 1 } : {}),
        },
        status: "PENDING",
      };

      const followUpResults = await Promise.all(
        activeFollowUps.map((followUpTemplateId) => {
          const derived = buildFollowUpPromptAndTarget({
            followUpTemplateId,
            primaryTemplateId: templateId,
            primaryPrompt: prompt,
            primaryTarget: primaryItem.target,
          });
          return generateDraft({
            templateId: followUpTemplateId,
            prompt: derived.prompt,
            target: derived.target,
            profile: state.profile,
            useGemini: false,
          });
        })
      );

      const followUpItems: QueueItem[] = followUpResults.map((fuRes, idx) => ({
        ...fuRes.item,
        id: `APR-${baseTimestamp}-B${idx + 1}`,
        createdAt,
        meta: {
          ...(fuRes.item.meta ?? {}),
          bundleId,
          bundlePrimaryTitle: primaryItem.title,
          bundleStep: idx + 2,
        },
        status: "PENDING",
      }));

      const itemsToQueue = [primaryItem, ...followUpItems];

      setState((prev) => {
        const nextLogs: LogEntry[] = itemsToQueue.map((queuedItem) =>
          makeLog(
            "info",
            `Zařazeno ke schválení [${queuedItem.targetKind}/${queuedItem.actionType}]: ${queuedItem.title}`
          )
        );
        if (result.fallbackMessage) {
          nextLogs.unshift(makeLog("warn", result.fallbackMessage));
        }
        return {
          ...prev,
          queue: [...itemsToQueue, ...prev.queue],
          logs: [...nextLogs, ...prev.logs].slice(0, 200),
        };
      });

      setBundleFollowUps([]);

      if (result.fallbackMessage) {
        showToast("warn", result.fallbackMessage);
      } else if (followUpItems.length > 0) {
        showToast(
          "success",
          `Připraveno do fronty ke schválení: hlavní návrh a ${followUpItems.length} navazující kroky.`
        );
      } else {
        showToast("success", "Návrh připraven do fronty ke schválení.");
      }

      setActiveTab("queue");
    } finally {
      setIsPreparing(false);
    }
  };

  const handleSaveQueueEdit = (
    id: string,
    updates: { title: string; target: string; payload: string }
  ) => {
    setState((prev) => {
      const targetItem = prev.queue.find((q) => q.id === id);
      if (!targetItem) return prev;
      const cleanTitle = updates.title.trim() || targetItem.title;
      let cleanTarget = updates.target.trim() || targetItem.target;
      if (
        targetItem.targetKind === "COLAB" &&
        !cleanTarget.toLowerCase().endsWith(".ipynb")
      ) {
        cleanTarget = `${cleanTarget.replace(/\.[^.]+$/, "")}.ipynb`;
      }
      const preflight = runPreflightCheck(
        targetItem.templateId,
        updates.payload,
        cleanTarget
      );
      return {
        ...prev,
        queue: prev.queue.map((q) =>
          q.id === id
            ? {
                ...q,
                title: cleanTitle,
                target: cleanTarget,
                payload: updates.payload,
                missingFields: preflight.missingFields,
                preflightChecks: preflight.checks,
                preflight,
                meta: {
                  ...(q.meta ?? {}),
                  title: cleanTitle,
                },
              }
            : q
        ),
        logs: [
          makeLog("info", `Upraven koncept před schválením: ${cleanTitle}`),
          ...prev.logs,
        ].slice(0, 200),
      };
    });
    showToast("success", "Úpravy konceptu uloženy.");
  };

  const handleApproveAndDeploy = async (
    id: string,
    editedPayload: string,
    editedTitle: string,
    editedTarget: string
  ) => {
    const item = state.queue.find((q) => q.id === id);
    if (!item) return;

    const cleanTitle = editedTitle.trim() || item.title;
    let cleanTarget = editedTarget.trim() || item.target;
    if (
      item.targetKind === "COLAB" &&
      !cleanTarget.toLowerCase().endsWith(".ipynb")
    ) {
      cleanTarget = `${cleanTarget.replace(/\.[^.]+$/, "")}.ipynb`;
    }

    if (item.targetKind === "COLAB" && !parseColabNotebook(editedPayload)) {
      showToast(
        "error",
        "Colab notebook (.ipynb) nemá platný JSON formát buněk. Oprav ho před nasazením."
      );
      return;
    }

    setDeployingId(id);
    try {
      const outcome = await dispatchToWebhook({
        webhookUrl: state.webhookUrl,
        token: state.webhookToken,
        useServerProxy: state.useServerProxy,
        serverProxyUrl: state.serverProxyUrl,
        actionType: item.actionType,
        target: cleanTarget,
        targetKind: item.targetKind,
        fileExtension: item.fileExtension,
        payload: editedPayload,
        meta: {
          ...(item.meta ?? {}),
          title: cleanTitle,
          templateId: item.templateId,
          ...(item.customOutputType
            ? { customOutputType: item.customOutputType }
            : {}),
          targetKind: item.targetKind,
          fileExtension: item.fileExtension,
          profile: state.profile,
        },
      });

      const deployedAt = formatNowCs();
      const prevDeployed = state.deployed.find(
        (d) => d.target === cleanTarget && d.actionType === item.actionType
      );

      const status: DeployedItem["status"] =
        outcome.transport === "local-only"
          ? "DEPLOYED_LOCAL_ONLY"
          : outcome.ok
            ? "DEPLOYED"
            : "WEBHOOK_ERROR";

      const deployedItem: DeployedItem = {
        id: `DEP-${Date.now()}`,
        createdAt: item.createdAt,
        deployedAt,
        templateId: item.templateId,
        templateLabel: item.templateLabel,
        actionType: item.actionType,
        targetKind: item.targetKind,
        fileExtension: item.fileExtension,
        ...(item.customOutputType
          ? { customOutputType: item.customOutputType }
          : {}),
        title: cleanTitle,
        target: cleanTarget,
        summary: item.summary,
        sourceMode: item.sourceMode,
        verifiedFacts: item.verifiedFacts,
        legalOrProcessNotes: item.legalOrProcessNotes,
        payload: editedPayload,
        previousPayload: prevDeployed ? prevDeployed.payload : null,
        status,
        webhookOutcome: outcome,
        ...(outcome.data ? { webhookResult: outcome.data } : {}),
        ...(outcome.error ? { webhookError: outcome.error } : {}),
      };

      setState((prev) => ({
        ...prev,
        queue: prev.queue.filter((q) => q.id !== id),
        deployed: [deployedItem, ...prev.deployed],
        logs: [
          makeLog(
            status === "WEBHOOK_ERROR" ? "error" : "success",
            status === "WEBHOOK_ERROR"
              ? `SCHVÁLENO, ale webhook selhal (${outcome.error || "chyba"}): ${cleanTitle}`
              : status === "DEPLOYED_LOCAL_ONLY"
                ? `SCHVÁLENO A ULOŽENO LOKÁLNĚ [${item.targetKind}/${item.actionType}]: ${cleanTitle}`
                : `SCHVÁLENO A NASAZENO [${item.targetKind}/${item.actionType}] (HTTP ${outcome.status}, ${outcome.durationMs} ms): ${cleanTitle}`
          ),
          ...prev.logs,
        ].slice(0, 200),
      }));

      if (status === "WEBHOOK_ERROR") {
        showToast(
          "error",
          `Uloženo lokálně, webhook vrátil chybu: ${outcome.error || "neznámá chyba"}`
        );
      } else if (status === "DEPLOYED_LOCAL_ONLY") {
        showToast("success", "Schváleno a uloženo lokálně.");
      } else {
        showToast("success", "Schváleno a úspěšně nasazeno na webhook.");
      }

      setActiveTab("deployed");
    } finally {
      setDeployingId(null);
    }
  };

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    const item = rejectTarget;
    setRejectTarget(null);
    setState((prev) => ({
      ...prev,
      queue: prev.queue.filter((q) => q.id !== item.id),
      logs: [
        makeLog("warn", `ZAMÍTNUTO [${item.targetKind}/${item.actionType}]: ${item.title}`),
        ...prev.logs,
      ].slice(0, 200),
    }));
    showToast("info", `Položka "${item.title}" byla zamítnuta.`);
  };

  const handleRetryWebhook = async (item: DeployedItem) => {
    setRetryingId(item.id);
    try {
      const outcome = await dispatchToWebhook({
        webhookUrl: state.webhookUrl,
        token: state.webhookToken,
        useServerProxy: state.useServerProxy,
        serverProxyUrl: state.serverProxyUrl,
        actionType: item.actionType,
        target: item.target,
        targetKind: item.targetKind,
        fileExtension: item.fileExtension,
        payload: item.payload,
        meta: {
          title: item.title,
          templateId: item.templateId,
          ...(item.customOutputType
            ? { customOutputType: item.customOutputType }
            : {}),
          targetKind: item.targetKind,
          fileExtension: item.fileExtension,
          profile: state.profile,
          retryOf: item.id,
        },
      });

      const nextStatus: DeployedItem["status"] =
        outcome.transport === "local-only"
          ? "DEPLOYED_LOCAL_ONLY"
          : outcome.ok
            ? "DEPLOYED"
            : "WEBHOOK_ERROR";

      setState((prev) => ({
        ...prev,
        deployed: prev.deployed.map((d) =>
          d.id === item.id
            ? {
                ...d,
                deployedAt: formatNowCs(),
                status: nextStatus,
                webhookOutcome: outcome,
                webhookResult: outcome.data ?? undefined,
                webhookError: outcome.error ?? undefined,
              }
            : d
        ),
        logs: [
          makeLog(
            outcome.ok ? "success" : "error",
            outcome.ok
              ? `OPAKOVANÉ ODESLÁNÍ ÚSPĚŠNÉ [${item.target}] (HTTP ${outcome.status})`
              : `OPAKOVANÉ ODESLÁNÍ SELHALO [${item.target}]: ${outcome.error || "chyba"}`
          ),
          ...prev.logs,
        ].slice(0, 200),
      }));

      if (outcome.ok) {
        showToast("success", "Opakované odeslání na webhook proběhlo úspěšně.");
      } else {
        showToast("error", `Webhook stále hlásí chybu: ${outcome.error}`);
      }
    } finally {
      setRetryingId(null);
    }
  };

  const handleRollback = (item: DeployedItem) => {
    if (item.previousPayload === null) return;

    if (webhookConfigured) {
      const preflight = runPreflightCheck(
        item.templateId,
        item.previousPayload,
        item.target
      );
      const rollbackQueueItem: QueueItem = {
        id: `APR-RB-${Date.now()}`,
        createdAt: formatNowCs(),
        templateId: item.templateId,
        templateLabel: item.templateLabel,
        actionType: item.actionType,
        targetKind: item.targetKind,
        fileExtension: item.fileExtension,
        ...(item.customOutputType
          ? { customOutputType: item.customOutputType }
          : {}),
        title: `ROLLBACK → ${item.target}`,
        target: item.target,
        summary: `Obnovení předchozí verze z položky nasazené ${item.deployedAt}.`,
        sourceMode: "local",
        verifiedFacts: [
          `Zdrojová záloha předchozí verze pro cíl: ${item.target}`,
        ],
        legalOrProcessNotes: [
          "Rollback je zařazen do schvalovací fronty, aby nedošlo k přepsání na webhooku bez potvrzení.",
        ],
        missingFields: preflight.missingFields,
        preflightChecks: preflight.checks,
        preflight,
        meta: {
          title: `ROLLBACK → ${item.target}`,
          templateId: item.templateId,
          ...(item.customOutputType
            ? { customOutputType: item.customOutputType }
            : {}),
          profile: state.profile,
          rollbackOf: item.id,
        },
        payload: item.previousPayload,
        status: "PENDING",
      };

      setState((prev) => ({
        ...prev,
        queue: [rollbackQueueItem, ...prev.queue],
        logs: [
          makeLog("warn", `Připraven rollback ke schválení: ${item.target}`),
          ...prev.logs,
        ].slice(0, 200),
      }));

      showToast(
        "info",
        "Předchozí verze byla vložena do fronty Ke schválení."
      );
      setActiveTab("queue");
      return;
    }

    const now = formatNowCs();
    const rolledBack: DeployedItem = {
      ...item,
      id: `DEP-${Date.now()}`,
      deployedAt: now,
      title: `ROLLBACK → ${item.target}`,
      payload: item.previousPayload,
      previousPayload: item.payload,
      status: "DEPLOYED_LOCAL_ONLY",
      webhookOutcome: null,
      webhookResult: undefined,
      webhookError: undefined,
    };

    setState((prev) => ({
      ...prev,
      deployed: [rolledBack, ...prev.deployed],
      logs: [
        makeLog("warn", `Lokální obnova předchozí verze: ${item.target}`),
        ...prev.logs,
      ].slice(0, 200),
    }));
    showToast("success", "Předchozí verze byla lokálně obnovena.");
  };

  const handleSaveSettings = (updates: {
    webhookUrl: string;
    webhookToken: string;
    serverProxyUrl: string;
    useServerProxy: boolean;
    profile: UserProfile;
  }) => {
    setState((prev) => ({
      ...prev,
      webhookUrl: updates.webhookUrl,
      webhookToken: updates.webhookToken,
      serverProxyUrl: updates.serverProxyUrl,
      useServerProxy: updates.useServerProxy,
      profile: updates.profile,
      logs: [
        makeLog("info", "Uloženo nastavení webhooku a osobního profilu."),
        ...prev.logs,
      ].slice(0, 200),
    }));
    showToast("success", "Nastavení bylo uloženo.");
  };

  const handleTestWebhook = async (
    url: string,
    token: string,
    useServerProxy: boolean,
    serverProxyUrl: string
  ) => {
    setIsTestingWebhook(true);
    try {
      const outcome = await dispatchToWebhook({
        webhookUrl: url,
        token,
        useServerProxy,
        serverProxyUrl,
        actionType: "PING",
        target: "DOME_CORE_PING",
        targetKind: "OTHER",
        fileExtension: ".json",
        payload: JSON.stringify({
          ping: true,
          timestamp: new Date().toISOString(),
        }),
        meta: { source: "settings-ping" },
      });
      setLastPingOutcome(outcome);
      setState((prev) => ({
        ...prev,
        logs: [
          makeLog(
            outcome.ok ? "success" : "error",
            outcome.ok
              ? `Test webhooku úspěšný (HTTP ${outcome.status}, ${outcome.durationMs} ms)`
              : `Test webhooku selhal: ${outcome.error || `HTTP ${outcome.status}`}`
          ),
          ...prev.logs,
        ].slice(0, 200),
      }));
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleSyncInboxAlerts = async () => {
    if (!webhookConfigured) {
      showToast("warn", "Webhook URL není nastaveno.");
      return;
    }

    setIsSyncingInbox(true);
    try {
      const outcome = await fetchInboxAlertsFromWebhook({
        webhookUrl: state.webhookUrl,
        token: state.webhookToken,
        useServerProxy: state.useServerProxy,
      });

      if (!outcome.ok) {
        setState((prev) => ({
          ...prev,
          logs: [
            makeLog(
              "error",
              `Synchronizace inboxu selhala: ${outcome.error || `HTTP ${outcome.status}`}`
            ),
            ...prev.logs,
          ].slice(0, 200),
        }));
        showToast(
          "error",
          outcome.error || "Nepodařilo se načíst upozornění z webhooku."
        );
        return;
      }

      let addedCount = 0;
      setState((prev) => {
        const existing = prev.inboxAlerts ?? [];
        const existingIds = new Set(existing.map((a) => a.id));
        const existingFingerprints = new Set(
          existing.map((a) => `${a.title}::${a.receivedAt}`)
        );

        const freshAlerts = outcome.alerts.filter((alert) => {
          const fp = `${alert.title}::${alert.receivedAt}`;
          return !existingIds.has(alert.id) && !existingFingerprints.has(fp);
        });
        addedCount = freshAlerts.length;

        return {
          ...prev,
          inboxAlerts: [...freshAlerts, ...existing].slice(0, 100),
          logs: [
            makeLog(
              "info",
              addedCount > 0
                ? `Synchronizace inboxu: načteno ${addedCount} nových upozornění z webhooku.`
                : "Synchronizace inboxu dokončena: žádná nová upozornění."
            ),
            ...prev.logs,
          ].slice(0, 200),
        };
      });

      if (addedCount > 0) {
        showToast(
          "success",
          `Načteno ${addedCount} nových upozornění ke kontrole.`
        );
      } else {
        showToast("info", "Webhook nevrátil žádná nová upozornění.");
      }
    } finally {
      setIsSyncingInbox(false);
    }
  };

  const handleUseInboxAlert = (alert: InboxAlertItem) => {
    if (alert.suggestedTemplateId) {
      setSelectedTemplate(alert.suggestedTemplateId);
    }
    if (alert.suggestedTarget) {
      setTarget(alert.suggestedTarget);
    }
    setPrompt(alert.suggestedPrompt || `${alert.title}\n\n${alert.summary}`);
    setState((prev) => ({
      ...prev,
      inboxAlerts: (prev.inboxAlerts ?? []).map((a) =>
        a.id === alert.id ? { ...a, handled: true } : a
      ),
      logs: [
        makeLog("info", `Načteno upozornění do zadání: ${alert.title}`),
        ...prev.logs,
      ].slice(0, 200),
    }));
    showToast("info", "Podklad z upozornění byl načten do zadání.");
  };

  const handleDismissInboxAlert = (id: string) => {
    setState((prev) => ({
      ...prev,
      inboxAlerts: (prev.inboxAlerts ?? []).map((a) =>
        a.id === id ? { ...a, handled: true } : a
      ),
      logs: [
        makeLog("info", `Skryto upozornění z inboxu (${id}).`),
        ...prev.logs,
      ].slice(0, 200),
    }));
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dome-core-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast("success", "Záloha JSON byla exportována.");
  };

  const handleImportJson = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson);
      const normalized = normalizeState(parsed);
      setState({
        ...normalized,
        logs: [
          makeLog("info", "Importován stav aplikace ze souboru JSON."),
          ...normalized.logs,
        ].slice(0, 200),
      });
      showToast("success", "Záloha JSON byla úspěšně importována.");
    } catch {
      showToast("error", "Soubor JSON není platná záloha DOME CORE.");
    }
  };

  const handleConfirmReset = () => {
    setResetDialogOpen(false);
    const fresh = createDefaultState();
    setState({
      ...fresh,
      logs: [makeLog("warn", "Data aplikace byla resetována na výchozí stav.")],
    });
    setLastPingOutcome(null);
    showToast("info", "Všechna uložená data byla resetována.");
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("success", "Text zkopírován do schránky.");
    } catch {
      showToast("warn", "Kopírování do schránky se nezdařilo.");
    }
  };

  const navItems: Array<{
    id: AppTab;
    label: string;
    mobileLabel: string;
    icon: React.ReactNode;
    count?: number;
  }> = useMemo(
    () => [
      {
        id: "prepare",
        label: "1. Zadání",
        mobileLabel: "Zadání",
        icon: <PenLine className="h-5 w-5" />,
      },
      {
        id: "queue",
        label: "2. Ke schválení",
        mobileLabel: "Schválení",
        icon: <ClipboardCheck className="h-5 w-5" />,
        count: pendingCount,
      },
      {
        id: "deployed",
        label: "3. Nasazeno & Log",
        mobileLabel: "Nasazeno",
        icon: <History className="h-5 w-5" />,
      },
      {
        id: "settings",
        label: "4. Profil & Webhook",
        mobileLabel: "Profil",
        icon: <SlidersHorizontal className="h-5 w-5" />,
      },
    ],
    [pendingCount]
  );

  return (
    <div className="min-h-dvh bg-[#0B0F17] bg-[radial-gradient(ellipse_at_top,_rgba(37,99,235,0.08),_transparent_55%)] text-slate-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/90 bg-[#0E131D]/90 backdrop-blur-md">
        <div className="px-5 py-5 border-b border-slate-800/80 flex items-center gap-3">
          <img
            src="/icons/icon.svg"
            alt="DOME CORE"
            className="h-9 w-9 shrink-0 rounded-xl"
          />
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-white leading-tight">
              DOME CORE
            </div>
            <p className="mt-0.5 text-xs text-slate-400 truncate">
              Osobní AI & Schvalovací brána
            </p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Hlavní navigace">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? "bg-blue-600/15 text-blue-200 border border-blue-500/30"
                    : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {typeof item.count === "number" && item.count > 0 && (
                  <span className="font-mono tabular-nums text-xs font-semibold text-amber-300">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-2.5 text-xs text-slate-400">
          <PWAInstallButton />
          <div className="flex items-center gap-2">
            <Webhook className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <span className="truncate">
              {webhookConfigured ? "Webhook připojen" : "Pouze lokálně"}
            </span>
          </div>
          <div className="text-slate-500 truncate">
            {state.profile.name || "Nepojmenovaný profil"}
            {state.profile.ds ? ` · DS ${state.profile.ds}` : ""}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (Mobile + Desktop) */}
        <header className="pt-safe border-b border-slate-800/80 bg-[#0B0F17]/85 backdrop-blur-md sticky top-0 z-30">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/icons/icon.svg"
                alt="DOME CORE"
                className="lg:hidden h-7 w-7 shrink-0 rounded-lg"
              />
              <span className="lg:hidden text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
                DOME CORE
              </span>
              <span className="hidden lg:inline text-lg font-semibold text-white whitespace-nowrap shrink-0">
                {currentMeta.title}
              </span>
              <span className="hidden md:inline text-xs text-slate-400 truncate">
                · {currentMeta.subtitle}
              </span>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div className="lg:hidden">
                <PWAInstallButton compact />
              </div>
              <span className="hidden sm:inline text-xs text-slate-400 whitespace-nowrap">
                {webhookConfigured ? "Webhook aktivní" : "Lokální režim"}
              </span>
              {webhookErrorCount > 0 && activeTab !== "deployed" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("deployed")}
                  className="min-h-[44px] px-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition-colors whitespace-nowrap tabular-nums"
                >
                  Chyby: {webhookErrorCount}
                </button>
              )}
              {pendingCount > 0 && activeTab !== "queue" && (
                <button
                  type="button"
                  onClick={() => setActiveTab("queue")}
                  className="min-h-[44px] px-3 rounded-lg bg-amber-500/15 border border-amber-500/30 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors whitespace-nowrap tabular-nums"
                >
                  Ke schválení: {pendingCount}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Toast Banner */}
        {toast && (
          <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm backdrop-blur-md ${
                toast.tone === "error"
                  ? "bg-rose-500/10 border-rose-500/30 text-rose-200"
                  : toast.tone === "warn"
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-200"
                    : toast.tone === "success"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-200"
                      : "bg-blue-500/10 border-blue-500/30 text-blue-200"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {toast.tone === "error" || toast.tone === "warn" ? (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                ) : toast.tone === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <Info className="h-4 w-4 shrink-0" />
                )}
                <span className="leading-snug">{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Zavřít oznámení"
                className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-lg hover:bg-white/10 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active Panel */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-10">
          {activeTab === "prepare" && (
            <PrepareView
              prompt={prompt}
              target={target}
              selectedTemplate={selectedTemplate}
              customOutputType={customOutputType}
              bundleFollowUps={bundleFollowUps}
              profile={state.profile}
              geminiAvailable={geminiAvailable}
              preferAiMode={state.preferAiMode}
              isPreparing={isPreparing}
              webhookConfigured={webhookConfigured}
              isSyncingInbox={isSyncingInbox}
              inboxAlerts={state.inboxAlerts ?? []}
              onPromptChange={setPrompt}
              onTargetChange={setTarget}
              onTemplateChange={setSelectedTemplate}
              onCustomOutputTypeChange={setCustomOutputType}
              onToggleBundleFollowUp={handleToggleBundleFollowUp}
              onToggleAiMode={(preferAi) =>
                setState((prev) => ({ ...prev, preferAiMode: preferAi }))
              }
              onSyncInboxAlerts={handleSyncInboxAlerts}
              onUseInboxAlert={handleUseInboxAlert}
              onDismissInboxAlert={handleDismissInboxAlert}
              onPrepare={handlePrepare}
              onClear={() => {
                setPrompt("");
                setTarget("");
                setBundleFollowUps([]);
              }}
            />
          )}

          {activeTab === "queue" && (
            <QueueView
              queue={state.queue}
              webhookConfigured={webhookConfigured}
              deployingId={deployingId}
              onSaveEdit={handleSaveQueueEdit}
              onApproveAndDeploy={handleApproveAndDeploy}
              onRequestReject={(item) => setRejectTarget(item)}
              onGoToPrepare={() => setActiveTab("prepare")}
              onCopyText={handleCopyText}
            />
          )}

          {activeTab === "deployed" && (
            <DeployedView
              deployed={state.deployed}
              logs={state.logs}
              webhookConfigured={webhookConfigured}
              retryingId={retryingId}
              onRetryWebhook={handleRetryWebhook}
              onRollback={handleRollback}
              onCopyText={handleCopyText}
              onClearLogs={() => {
                setState((prev) => ({ ...prev, logs: [] }));
                showToast("info", "Historie událostí byla vymazána.");
              }}
            />
          )}

          {activeTab === "settings" && (
            <SettingsView
              state={state}
              geminiAvailable={geminiAvailable}
              isTestingWebhook={isTestingWebhook}
              lastPingOutcome={lastPingOutcome}
              onSaveSettings={handleSaveSettings}
              onTestWebhook={handleTestWebhook}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onImportError={(msg) => showToast("error", msg)}
              onRequestReset={() => setResetDialogOpen(true)}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb Navigation */}
      <nav
        aria-label="Mobilní navigace"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0E131D]/95 backdrop-blur-md border-t border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors relative ${
                  isActive
                    ? "text-blue-400"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <div className="relative">
                  {item.icon}
                  {typeof item.count === "number" && item.count > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-[#0B0F17] text-[10px] font-bold font-mono tabular-nums flex items-center justify-center">
                      {item.count}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-medium tracking-tight whitespace-nowrap">
                  {item.mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* In-App Confirmation Dialogs */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Zamítnout položku?"
        description={
          rejectTarget
            ? `Položka "${rejectTarget.title}" bude odstraněna ze schvalovací fronty a zaznamenána v historii jako zamítnutá.`
            : ""
        }
        confirmLabel="Zamítnout"
        tone="danger"
        onConfirm={handleConfirmReject}
        onCancel={() => setRejectTarget(null)}
      />

      <ConfirmDialog
        open={resetDialogOpen}
        title="Resetovat všechna data?"
        description="Opravdu smazat uloženou schvalovací frontu, nasazené položky, historii a obnovit výchozí profil? Tuto akci nelze vrátit, pokud nemáš exportovanou zálohu JSON."
        confirmLabel="Resetovat data"
        tone="danger"
        onConfirm={handleConfirmReset}
        onCancel={() => setResetDialogOpen(false)}
      />
    </div>
  );
}
