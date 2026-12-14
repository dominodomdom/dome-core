import React, { useMemo } from "react";
import {
  AlertCircle,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Clock,
  Cpu,
  Eraser,
  FileCode2,
  FileText,
  FolderGit2,
  Layers,
  Mail,
  RefreshCw,
  Scale,
  ShieldCheck,
  Sparkles,
  Square,
  Table2,
  Terminal,
} from "lucide-react";
import type {
  CustomOutputType,
  InboxAlertItem,
  TemplateId,
  TemplateSelection,
  UserProfile,
} from "../types";
import {
  CUSTOM_OUTPUT_OPTIONS,
  detectTemplate,
  extractVerifiedFacts,
  resolveOutputTargetMeta,
  runPreflightCheck,
  TEMPLATE_CATALOG,
  TEMPLATE_ORDER,
  WORKFLOW_BUNDLE_STEPS,
} from "../lib/templates";

interface PrepareViewProps {
  prompt: string;
  target: string;
  selectedTemplate: TemplateSelection;
  customOutputType: CustomOutputType;
  bundleFollowUps: TemplateId[];
  profile: UserProfile;
  geminiAvailable: boolean;
  preferAiMode: boolean;
  isPreparing: boolean;
  webhookConfigured: boolean;
  isSyncingInbox: boolean;
  inboxAlerts?: InboxAlertItem[];
  onPromptChange: (value: string) => void;
  onTargetChange: (value: string) => void;
  onTemplateChange: (value: TemplateSelection) => void;
  onCustomOutputTypeChange: (value: CustomOutputType) => void;
  onToggleBundleFollowUp: (templateId: TemplateId) => void;
  onToggleAiMode: (preferAi: boolean) => void;
  onSyncInboxAlerts?: () => void;
  onUseInboxAlert?: (alert: InboxAlertItem) => void;
  onDismissInboxAlert?: (id: string) => void;
  onPrepare: () => void;
  onClear: () => void;
}

const TEMPLATE_ICONS: Record<TemplateId, React.ReactNode> = {
  SCRIPT_DEPLOY: <FileCode2 className="h-4 w-4 shrink-0" />,
  GOOGLE_COLAB: <BookOpen className="h-4 w-4 shrink-0" />,
  GCP_CONSOLE: <Terminal className="h-4 w-4 shrink-0" />,
  OFFICIAL_FILING: <FileText className="h-4 w-4 shrink-0" />,
  SCHEDULE_EXCUSE: <Clock className="h-4 w-4 shrink-0" />,
  LEGAL_ANALYSIS: <Scale className="h-4 w-4 shrink-0" />,
  EMAIL_OUT: <Mail className="h-4 w-4 shrink-0" />,
  CALENDAR_EVENT: <Calendar className="h-4 w-4 shrink-0" />,
  TASK_ITEM: <CheckSquare className="h-4 w-4 shrink-0" />,
  SHEET_ROW: <Table2 className="h-4 w-4 shrink-0" />,
  CUSTOM_TARGET: <FolderGit2 className="h-4 w-4 shrink-0" />,
};

export const PrepareView: React.FC<PrepareViewProps> = ({
  prompt,
  target,
  selectedTemplate,
  customOutputType,
  bundleFollowUps,
  profile,
  geminiAvailable,
  preferAiMode,
  isPreparing,
  webhookConfigured,
  isSyncingInbox,
  inboxAlerts = [],
  onPromptChange,
  onTargetChange,
  onTemplateChange,
  onCustomOutputTypeChange,
  onToggleBundleFollowUp,
  onToggleAiMode,
  onSyncInboxAlerts,
  onUseInboxAlert,
  onDismissInboxAlert,
  onPrepare,
  onClear,
}) => {
  const unhandledAlerts = useMemo(
    () => inboxAlerts.filter((a) => !a.handled),
    [inboxAlerts]
  );
  const autoRoute = useMemo(
    () => detectTemplate(`${prompt} ${target}`),
    [prompt, target]
  );

  const effectiveTemplateId: TemplateId =
    selectedTemplate === "AUTO" ? autoRoute.templateId : selectedTemplate;
  const effectiveTemplate = TEMPLATE_CATALOG[effectiveTemplateId];

  const resolvedTargetMeta = useMemo(
    () =>
      resolveOutputTargetMeta(
        effectiveTemplateId,
        target,
        effectiveTemplateId === "CUSTOM_TARGET" ? customOutputType : undefined
      ),
    [effectiveTemplateId, target, customOutputType]
  );

  const preflight = useMemo(
    () => runPreflightCheck(effectiveTemplateId, prompt, target),
    [effectiveTemplateId, prompt, target]
  );

  const verifiedFacts = useMemo(
    () => extractVerifiedFacts(prompt, target, profile),
    [prompt, target, profile]
  );

  const availableBundleSteps = useMemo(
    () =>
      WORKFLOW_BUNDLE_STEPS.filter(
        (step) => step.templateId !== effectiveTemplateId
      ),
    [effectiveTemplateId]
  );

  const activeFollowUpCount = useMemo(
    () =>
      bundleFollowUps.filter((tid) => tid !== effectiveTemplateId).length,
    [bundleFollowUps, effectiveTemplateId]
  );

  const handleSelectTemplate = (templateId: TemplateId) => {
    onTemplateChange(templateId);
  };

  const handleInsertSample = () => {
    onTargetChange(effectiveTemplate.sampleTarget);
    onPromptChange(effectiveTemplate.samplePrompt);
  };

  return (
    <div className="space-y-6">
      {(unhandledAlerts.length > 0 || webhookConfigured) && (
        <section
          className={`rounded-2xl bg-[#111827]/85 backdrop-blur-md border p-4 sm:p-5 space-y-3 ${
            unhandledAlerts.length > 0
              ? "border-amber-500/35 shadow-lg shadow-black/20"
              : "border-slate-800/90"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Bell
                className={`h-4 w-4 shrink-0 ${
                  unhandledAlerts.length > 0 ? "text-amber-300" : "text-slate-400"
                }`}
              />
              <h2
                className={`text-sm font-semibold ${
                  unhandledAlerts.length > 0 ? "text-amber-200" : "text-slate-200"
                }`}
              >
                {unhandledAlerts.length > 0
                  ? `Upozornění z inboxu k vyřízení (${unhandledAlerts.length})`
                  : "Upozornění z webhook inboxu (0 nových)"}
              </h2>
            </div>

            {webhookConfigured && onSyncInboxAlerts && (
              <button
                type="button"
                disabled={isSyncingInbox}
                onClick={onSyncInboxAlerts}
                className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isSyncingInbox ? "animate-spin" : ""}`}
                />
                <span>
                  {isSyncingInbox
                    ? "Načítám upozornění…"
                    : "Načíst nová upozornění z webhooku"}
                </span>
              </button>
            )}
          </div>

          {unhandledAlerts.length > 0 && (
            <div className="space-y-2.5">
              {unhandledAlerts.map((alert) => {
                const alertTemplateId: TemplateId =
                  alert.suggestedTemplateId ?? "OFFICIAL_FILING";
                const alertPreflight = runPreflightCheck(
                  alertTemplateId,
                  alert.suggestedPrompt || alert.summary,
                  alert.suggestedTarget || ""
                );

                return (
                  <div
                    key={alert.id}
                    className="rounded-xl border border-slate-800 bg-[#0B0F17]/90 p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                        <span className="font-medium text-amber-300">
                          {alert.source}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {alert.receivedAt}
                        </span>
                        {alert.suggestedTemplateId && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-blue-300">
                              {TEMPLATE_CATALOG[alert.suggestedTemplateId]?.shortLabel}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-semibold text-slate-100">
                        {alert.title}
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        {alert.summary}
                      </p>
                      <p
                        className={`text-xs leading-relaxed ${
                          alertPreflight.missingFields.length > 0
                            ? "text-amber-300/90"
                            : "text-emerald-300/90"
                        }`}
                      >
                        {alertPreflight.missingFields.length > 0
                          ? `K rozhodnutí chybí doplnit: ${alertPreflight.missingFields.join(", ")}`
                          : "Podklady jsou připraveny k převedení do zadání."}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onUseInboxAlert && (
                        <button
                          type="button"
                          onClick={() => onUseInboxAlert(alert)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap"
                        >
                          Připravit do fronty
                        </button>
                      )}
                      {onDismissInboxAlert && (
                        <button
                          type="button"
                          onClick={() => onDismissInboxAlert(alert.id)}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-700 bg-slate-800/60 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                        >
                          Skrýt
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Primary Input & Routing */}
        <div className="lg:col-span-7 rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800/80">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-100">
                Nové zadání do schvalovací fronty
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Vše se nejdříve připraví jako návrh. K nasazení dojde až po tvém schválení.
              </p>
            </div>
            {geminiAvailable ? (
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-900 border border-slate-800">
                <button
                  type="button"
                  onClick={() => onToggleAiMode(true)}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    preferAiMode
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Gemini AI
                </button>
                <button
                  type="button"
                  onClick={() => onToggleAiMode(false)}
                  className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    !preferAiMode
                      ? "bg-slate-700 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Lokální šablony
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <Cpu className="h-3.5 w-3.5 text-slate-400" />
                Lokální šablonový režim
              </span>
            )}
          </div>

          {/* Quick Template Selector (does not overwrite typed prompt/target) */}
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-xs font-medium text-slate-400">
                Katalog cílových prostředí a šablon ({TEMPLATE_ORDER.length})
              </span>
              <button
                type="button"
                onClick={handleInsertSample}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-blue-300 hover:bg-slate-800 hover:text-blue-200 transition-colors whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>Vložit ukázku ({effectiveTemplate.shortLabel})</span>
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {TEMPLATE_ORDER.map((tid) => {
                const tpl = TEMPLATE_CATALOG[tid];
                const isSelected = selectedTemplate === tid;
                const isAutoMatched =
                  selectedTemplate === "AUTO" && autoRoute.templateId === tid;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => handleSelectTemplate(tid)}
                    className={`min-h-[44px] inline-flex items-center justify-start gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors whitespace-nowrap truncate ${
                      isSelected
                        ? "bg-blue-500/15 border-blue-500/50 text-blue-200"
                        : isAutoMatched
                          ? "bg-blue-500/5 border-blue-500/30 text-slate-200"
                          : "bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    {TEMPLATE_ICONS[tid]}
                    <span className="truncate">{tpl.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Prompt Input */}
          <div className="mt-5">
            <label
              htmlFor="promptInput"
              className="block text-sm font-medium text-slate-200 mb-2"
            >
              Co potřebuješ připravit, naplánovat nebo nasadit?
            </label>
            <textarea
              id="promptInput"
              value={prompt}
              onChange={(e) => onPromptChange(e.target.value)}
              rows={5}
              placeholder="Např.: Vytvoř Colab notebook (.ipynb) pro analýzu dat, nebo: Připrav gcloud skript do Cloud Shellu, nebo: Napiš odvolání sp. zn. SZ P4/489404/26."
              className="w-full rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3.5 py-3 text-sm sm:text-base text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-y min-h-[132px]"
            />
          </div>

          {/* Template Selector + Target */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="templateSelect"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Cílové prostředí / šablona
              </label>
              <select
                id="templateSelect"
                value={selectedTemplate}
                onChange={(e) =>
                  onTemplateChange(e.target.value as TemplateSelection)
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                <option value="AUTO">Automaticky podle zadání (Router)</option>
                {TEMPLATE_ORDER.map((tid) => (
                  <option key={tid} value={tid}>
                    {TEMPLATE_CATALOG[tid].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="targetInput"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Cíl / název souboru / spis / endpoint
              </label>
              <input
                id="targetInput"
                type="text"
                value={target}
                onChange={(e) => onTargetChange(e.target.value)}
                placeholder={effectiveTemplate.targetPlaceholder}
                className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3.5 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Custom Output Type selector when CUSTOM_TARGET is active */}
          {effectiveTemplateId === "CUSTOM_TARGET" && (
            <div className="mt-4">
              <label
                htmlFor="customOutputSelect"
                className="block text-xs font-medium text-slate-400 mb-1.5"
              >
                Typ výstupu pro vlastní cíl
              </label>
              <select
                id="customOutputSelect"
                value={customOutputType}
                onChange={(e) =>
                  onCustomOutputTypeChange(e.target.value as CustomOutputType)
                }
                className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
              >
                {CUSTOM_OUTPUT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label} → {opt.actionType}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Workflow Bundles: Optional independent follow-up items */}
          <div className="mt-5 pt-4 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                <Layers className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                <span>Balíček navazujících kroků (volitelné)</span>
              </div>
              <span className="text-xs text-slate-400">
                Každý krok jde do fronty samostatně ke schválení
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {availableBundleSteps.map((step) => {
                const isChecked = bundleFollowUps.includes(step.templateId);
                return (
                  <button
                    key={step.templateId}
                    type="button"
                    aria-pressed={isChecked}
                    onClick={() => onToggleBundleFollowUp(step.templateId)}
                    className={`min-h-[44px] text-left rounded-xl border px-3 py-2.5 transition-colors flex items-start gap-2.5 ${
                      isChecked
                        ? "bg-blue-500/15 border-blue-500/50 text-blue-100"
                        : "bg-[#0B0F17]/80 border-slate-800 text-slate-300 hover:border-slate-700 hover:text-white"
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="h-4 w-4 text-blue-400 shrink-0 mt-0.5" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    )}
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold leading-snug">
                        {step.label}
                      </span>
                      <span className="block text-[11px] text-slate-400 leading-snug mt-0.5">
                        {step.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              type="button"
              disabled={isPreparing}
              onClick={onPrepare}
              className="min-h-[48px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
            >
              <span>
                {isPreparing
                  ? "Připravuji návrh…"
                  : activeFollowUpCount > 0
                    ? `Připravit ke schválení (+${activeFollowUpCount})`
                    : "Připravit ke schválení"}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              disabled={isPreparing || (!prompt && !target && activeFollowUpCount === 0)}
              onClick={onClear}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 transition-colors whitespace-nowrap"
            >
              <Eraser className="h-4 w-4" />
              <span>Vyčistit</span>
            </button>
          </div>
        </div>

        {/* Right Column: Live Router & Preflight Check */}
        <aside className="lg:col-span-5 rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 space-y-5">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">
                Směrování & webhook adaptér
              </h3>
              <span className="text-xs font-mono text-blue-300">
                {resolvedTargetMeta.targetKind} · {resolvedTargetMeta.fileExtension}
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-200 font-medium">
              {effectiveTemplate.label}
            </p>
            <p className="mt-0.5 text-xs font-mono text-slate-400">
              actionType: {resolvedTargetMeta.actionType}
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              {selectedTemplate === "AUTO"
                ? autoRoute.reason
                : effectiveTemplate.description}
            </p>
            {selectedTemplate === "AUTO" && autoRoute.matchedKeywords.length > 0 && (
              <p className="mt-1.5 text-xs text-slate-400">
                Rozpoznané signály:{" "}
                <span className="text-slate-200 font-mono">
                  {autoRoute.matchedKeywords.join(", ")}
                </span>
              </p>
            )}
          </div>

          {/* Preflight Check */}
          <div className="pt-4 border-t border-slate-800/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                {preflight.missingFields.length > 0 ? (
                  <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                )}
                <span>Preflight kontrola náležitostí</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {preflight.passedCount}/{preflight.totalCount}
              </span>
            </div>

            <ul className="mt-2.5 space-y-2 text-xs">
              {preflight.checks.map((check) => (
                <li key={check.label} className="flex items-start gap-2">
                  {check.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <span className={check.ok ? "text-slate-300" : "text-amber-200"}>
                    {check.label}
                  </span>
                </li>
              ))}
            </ul>

            {preflight.missingFields.length > 0 && (
              <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">
                Chybějící údaje (ID projektu, klíče, sp. zn., data) nebudou vymyšleny — návrh se připraví se zástupnými značkami k doplnění před schválením.
              </p>
            )}
          </div>

          {/* Verified Facts */}
          <div className="pt-4 border-t border-slate-800/80">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>Ověřená fakta (ze zadání a profilu)</span>
            </div>
            {verifiedFacts.length > 0 ? (
              <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
                {verifiedFacts.map((fact) => (
                  <li key={fact} className="leading-relaxed">
                    • {fact}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1.5 text-xs text-slate-400">
                Zatím nezachycena žádná konkrétní data, projekty ani spisové značky.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
