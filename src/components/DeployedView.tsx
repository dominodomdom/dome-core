import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  GitCompare,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import type { DeployedItem, LogEntry } from "../types";
import { isSafeHttpUrl } from "../lib/storage";

interface DeployedViewProps {
  deployed: DeployedItem[];
  logs: LogEntry[];
  webhookConfigured: boolean;
  retryingId: string | null;
  onRetryWebhook: (item: DeployedItem) => void;
  onRollback: (item: DeployedItem) => void;
  onCopyText: (text: string) => void;
  onClearLogs: () => void;
}

type FilterMode = "all" | "deployed" | "errors";

interface DiffLine {
  kind: "same" | "add" | "remove";
  text: string;
  oldLine: number | null;
  newLine: number | null;
}

interface DiffSummary {
  lines: DiffLine[];
  addedCount: number;
  removedCount: number;
}

function computeLineDiff(previousText: string, currentText: string): DiffSummary {
  const prevLines = previousText.split(/\r?\n/);
  const currLines = currentText.split(/\r?\n/);
  const m = prevLines.length;
  const n = currLines.length;

  // Guard against quadratic memory/CPU for very large payloads (> 450 lines)
  if (m > 450 || n > 450) {
    const fallbackLines: DiffLine[] = [];
    const maxLen = Math.max(m, n);
    let addedCount = 0;
    let removedCount = 0;
    for (let i = 0; i < maxLen; i += 1) {
      const hasPrev = i < m;
      const hasCurr = i < n;
      if (hasPrev && hasCurr && prevLines[i] === currLines[i]) {
        fallbackLines.push({
          kind: "same",
          text: prevLines[i],
          oldLine: i + 1,
          newLine: i + 1,
        });
      } else {
        if (hasPrev) {
          removedCount += 1;
          fallbackLines.push({
            kind: "remove",
            text: prevLines[i],
            oldLine: i + 1,
            newLine: null,
          });
        }
        if (hasCurr) {
          addedCount += 1;
          fallbackLines.push({
            kind: "add",
            text: currLines[i],
            oldLine: null,
            newLine: i + 1,
          });
        }
      }
    }
    return { lines: fallbackLines, addedCount, removedCount };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0)
  );

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (prevLines[i] === currLines[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let addedCount = 0;
  let removedCount = 0;

  while (i < m && j < n) {
    if (prevLines[i] === currLines[j]) {
      lines.push({
        kind: "same",
        text: prevLines[i],
        oldLine: i + 1,
        newLine: j + 1,
      });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      removedCount += 1;
      lines.push({
        kind: "remove",
        text: prevLines[i],
        oldLine: i + 1,
        newLine: null,
      });
      i += 1;
    } else {
      addedCount += 1;
      lines.push({
        kind: "add",
        text: currLines[j],
        oldLine: null,
        newLine: j + 1,
      });
      j += 1;
    }
  }

  while (i < m) {
    removedCount += 1;
    lines.push({
      kind: "remove",
      text: prevLines[i],
      oldLine: i + 1,
      newLine: null,
    });
    i += 1;
  }

  while (j < n) {
    addedCount += 1;
    lines.push({
      kind: "add",
      text: currLines[j],
      oldLine: null,
      newLine: j + 1,
    });
    j += 1;
  }

  return { lines, addedCount, removedCount };
}

export const DeployedView: React.FC<DeployedViewProps> = ({
  deployed,
  logs,
  webhookConfigured,
  retryingId,
  onRetryWebhook,
  onRollback,
  onCopyText,
  onClearLogs,
}) => {
  const [filter, setFilter] = useState<FilterMode>("all");
  const [search, setSearch] = useState("");
  const [expandedResponses, setExpandedResponses] = useState<Record<string, boolean>>({});
  const [expandedDiffs, setExpandedDiffs] = useState<Record<string, boolean>>({});

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return deployed.filter((item) => {
      if (filter === "errors" && item.status !== "WEBHOOK_ERROR") return false;
      if (filter === "deployed" && item.status === "WEBHOOK_ERROR") return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.target.toLowerCase().includes(q) ||
        item.templateLabel.toLowerCase().includes(q) ||
        item.payload.toLowerCase().includes(q)
      );
    });
  }, [deployed, filter, search]);

  const toggleResponse = (id: string) => {
    setExpandedResponses((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleDiff = (id: string) => {
    setExpandedDiffs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Filter & Search */}
      <div className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B0F17]/90 border border-slate-800 self-start">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filter === "all"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Vše ({deployed.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter("deployed")}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filter === "deployed"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Úspěšné
          </button>
          <button
            type="button"
            onClick={() => setFilter("errors")}
            className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              filter === "errors"
                ? "bg-blue-600 text-white"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Chyby
          </button>
        </div>

        <div className="relative flex-1 sm:max-w-xs">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Hledat v nasazených akcích…"
            className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 pl-9 pr-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Deployed List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 p-8 text-center">
          <p className="text-sm text-slate-400">
            {deployed.length === 0
              ? "Zatím nebyla schválena ani nasazena žádná položka."
              : "Žádná položka neodpovídá zvolenému filtru."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const outcome = item.webhookOutcome;
            const isError = item.status === "WEBHOOK_ERROR";
            const isLocalOnly = item.status === "DEPLOYED_LOCAL_ONLY";
            const isExpanded = Boolean(expandedResponses[item.id]);
            const isDiffOpen = Boolean(expandedDiffs[item.id]);
            const links = (outcome?.links ?? []).filter((link) =>
              isSafeHttpUrl(link.url)
            );
            const diffSummary =
              isDiffOpen && item.previousPayload !== null
                ? computeLineDiff(item.previousPayload, item.payload)
                : null;

            return (
              <article
                key={item.id}
                className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 space-y-4"
              >
                {/* Status & Metadata */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {isError ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                        <AlertCircle className="h-3.5 w-3.5" />
                        Chyba webhooku
                      </span>
                    ) : isLocalOnly ? (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-300">
                        <HardDrive className="h-3.5 w-3.5" />
                        Uloženo lokálně
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Nasazeno
                      </span>
                    )}
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="text-slate-300">{item.templateLabel}</span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-blue-300">
                      {item.targetKind}
                      {item.customOutputType ? `/${item.customOutputType}` : ""} ({item.fileExtension})
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="font-mono text-slate-400">{item.actionType}</span>
                    {outcome && outcome.transport !== "local-only" && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          HTTP {outcome.status || "—"} · {outcome.durationMs} ms
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-slate-400">
                    {item.deployedAt}
                  </span>
                </div>

                {/* Title & Target */}
                <div>
                  <h3 className="text-base font-semibold text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                    Cíl: <span className="text-slate-200">{item.target}</span>
                  </p>
                </div>

                {/* Webhook Error Details */}
                {isError && (outcome?.error || item.webhookError) && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs sm:text-sm text-rose-200 space-y-2">
                    <div className="font-semibold">
                      Webhook hlásí chybu: {outcome?.error || item.webhookError}
                    </div>
                    <p className="text-xs text-rose-200/80">
                      Položka je bezpečně uložena lokálně. Můžeš zkontrolovat URL/token v nastavení a odeslání zopakovat.
                    </p>
                  </div>
                )}

                {/* Result Links */}
                {links.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    {links.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-blue-500/30 bg-blue-500/10 px-3.5 py-2 text-xs sm:text-sm font-medium text-blue-300 hover:bg-blue-500/20 hover:text-blue-200 transition-colors"
                      >
                        <span>{link.label}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ))}
                  </div>
                )}

                {/* Payload Preview */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-medium text-slate-400">
                      Nasazený obsah
                    </span>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([item.payload], {
                            type: "text/plain;charset=utf-8",
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement("a");
                          const rawClean = item.target
                            .replace(/[^a-zA-Z0-9_.-]/g, "_")
                            .replace(/^_+/, "");
                          const cleanName = rawClean || "dome-core-output";
                          a.href = url;
                          a.download = cleanName.endsWith(item.fileExtension)
                            ? cleanName
                            : `${cleanName}${item.fileExtension}`;
                          a.click();
                          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                        }}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <span>Stáhnout {item.fileExtension}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onCopyText(item.payload)}
                        className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Kopírovat</span>
                      </button>
                    </div>
                  </div>
                  <pre className="rounded-xl border border-slate-800 bg-[#0B0F17]/90 p-3.5 font-mono text-xs text-slate-200 whitespace-pre-wrap break-words max-h-64 overflow-auto leading-relaxed">
                    {item.payload}
                  </pre>
                </div>

                {/* Backup Line-by-Line Diff Inspector */}
                {item.previousPayload !== null && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => toggleDiff(item.id)}
                      className="min-h-[44px] inline-flex items-center gap-2 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors"
                    >
                      <GitCompare className="h-4 w-4 shrink-0" />
                      <span>
                        {isDiffOpen
                          ? "Skrýt porovnání se zálohou"
                          : "Porovnat se zálohou (předtím vs. nyní)"}
                      </span>
                      {isDiffOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>

                    {isDiffOpen && diffSummary && (
                      <div className="mt-2 rounded-xl border border-slate-800 bg-[#0B0F17]/95 overflow-hidden">
                        <div className="px-3.5 py-2 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-slate-400">
                            Rozdíl mezi zálohou (předtím) a aktuálně nasazenou verzí (nyní)
                          </span>
                          <span className="font-mono tabular-nums space-x-3">
                            <span className="text-emerald-300">
                              +{diffSummary.addedCount} ř.
                            </span>
                            <span className="text-rose-300">
                              -{diffSummary.removedCount} ř.
                            </span>
                          </span>
                        </div>
                        {diffSummary.addedCount === 0 && diffSummary.removedCount === 0 ? (
                          <div className="p-3.5 text-xs text-slate-400">
                            Obsah zálohy i aktuální verze je shodný.
                          </div>
                        ) : (
                          <div className="max-h-72 overflow-auto font-mono text-xs leading-relaxed divide-y divide-slate-900/60">
                            {diffSummary.lines.map((line, lineIdx) => {
                              const rowClass =
                                line.kind === "add"
                                  ? "bg-emerald-500/10 text-emerald-200"
                                  : line.kind === "remove"
                                    ? "bg-rose-500/10 text-rose-200"
                                    : "text-slate-400";
                              const marker =
                                line.kind === "add"
                                  ? "+"
                                  : line.kind === "remove"
                                    ? "-"
                                    : " ";
                              return (
                                <div
                                  key={lineIdx}
                                  className={`px-3 py-0.5 flex items-start gap-2.5 whitespace-pre-wrap break-words ${rowClass}`}
                                >
                                  <span className="w-8 shrink-0 text-right tabular-nums text-slate-500 select-none">
                                    {line.oldLine ?? ""}
                                  </span>
                                  <span className="w-8 shrink-0 text-right tabular-nums text-slate-500 select-none">
                                    {line.newLine ?? ""}
                                  </span>
                                  <span
                                    aria-label={
                                      line.kind === "add"
                                        ? "Přidáno"
                                        : line.kind === "remove"
                                          ? "Odebráno"
                                          : "Beze změny"
                                    }
                                    className="w-3 shrink-0 font-bold select-none"
                                  >
                                    {marker}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    {line.text || " "}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Raw Webhook Response Inspector */}
                {outcome && (outcome.rawText || outcome.data) && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => toggleResponse(item.id)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                      <span>
                        {isExpanded
                          ? "Skrýt odpověď webhooku"
                          : "Zobrazit surovou odpověď webhooku"}
                      </span>
                    </button>
                    {isExpanded && (
                      <pre className="mt-2 rounded-xl border border-slate-800 bg-[#0B0F17]/90 p-3 font-mono text-xs text-slate-300 whitespace-pre-wrap break-words max-h-48 overflow-auto">
                        {outcome.data
                          ? JSON.stringify(outcome.data, null, 2)
                          : outcome.rawText}
                      </pre>
                    )}
                  </div>
                )}

                {/* Actions: Retry & Rollback */}
                {(isError || item.previousPayload !== null) && (
                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-slate-800/80">
                    {isError && webhookConfigured && (
                      <button
                        type="button"
                        disabled={retryingId === item.id}
                        onClick={() => onRetryWebhook(item)}
                        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-60 transition-colors whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${retryingId === item.id ? "animate-spin" : ""}`}
                        />
                        <span>
                          {retryingId === item.id
                            ? "Opakuji odeslání…"
                            : "Znovu odeslat na webhook"}
                        </span>
                      </button>
                    )}

                    {item.previousPayload !== null && (
                      <button
                        type="button"
                        onClick={() => onRollback(item)}
                        className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs sm:text-sm font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>
                          {webhookConfigured
                            ? "Připravit rollback ke schválení"
                            : "Obnovit předchozí verzi"}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Event Log */}
      <section className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
          <h3 className="text-sm font-semibold text-slate-100">
            Historie událostí ({logs.length})
          </h3>
          {logs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs text-slate-400 hover:text-rose-300 hover:bg-slate-800 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Vymazat log</span>
            </button>
          )}
        </div>

        {logs.length === 0 ? (
          <p className="mt-4 text-xs text-slate-500">Zatím žádné záznamy.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-800/60 max-h-80 overflow-auto">
            {logs.slice(0, 60).map((entry) => {
              const levelColor =
                entry.level === "error"
                  ? "text-rose-300"
                  : entry.level === "warn"
                    ? "text-amber-300"
                    : entry.level === "success"
                      ? "text-emerald-300"
                      : "text-slate-300";

              return (
                <li
                  key={entry.id}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3 text-xs"
                >
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {entry.time}
                  </span>
                  <span className={`${levelColor} leading-relaxed break-words`}>
                    {entry.text}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
};
