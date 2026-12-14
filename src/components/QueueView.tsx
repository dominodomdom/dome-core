import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Crosshair,
  FileText,
  FileWarning,
  Plus,
  Rocket,
  Save,
  Trash2,
} from "lucide-react";
import type { ColabNotebook, QueueItem } from "../types";
import {
  CUSTOM_OUTPUT_OPTIONS,
  parseColabNotebook,
  runPreflightCheck,
  TEMPLATE_CATALOG,
} from "../lib/templates";

interface QueueViewProps {
  queue: QueueItem[];
  webhookConfigured: boolean;
  deployingId: string | null;
  onSaveEdit: (
    id: string,
    updates: { title: string; target: string; payload: string }
  ) => void;
  onApproveAndDeploy: (
    id: string,
    editedPayload: string,
    editedTitle: string,
    editedTarget: string
  ) => void;
  onRequestReject: (item: QueueItem) => void;
  onGoToPrepare: () => void;
  onCopyText: (text: string) => void;
}

interface PlaceholderLocation {
  cellIdx: number;
  start: number;
  end: number;
  tag: string;
}

const PLACEHOLDER_REGEX = /\[DOPLNIT[^\]]*\]/g;

const QueueCard: React.FC<{
  item: QueueItem;
  webhookConfigured: boolean;
  isDeploying: boolean;
  onSaveEdit: QueueViewProps["onSaveEdit"];
  onApproveAndDeploy: QueueViewProps["onApproveAndDeploy"];
  onRequestReject: QueueViewProps["onRequestReject"];
  onCopyText: QueueViewProps["onCopyText"];
}> = ({
  item,
  webhookConfigured,
  isDeploying,
  onSaveEdit,
  onApproveAndDeploy,
  onRequestReject,
  onCopyText,
}) => {
  const [title, setTitle] = useState(item.title);
  const [target, setTarget] = useState(item.target);
  const [payload, setPayload] = useState(item.payload);
  const [placeholderCursor, setPlaceholderCursor] = useState(0);

  const payloadTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const cellTextareaRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    setTitle(item.title);
    setTarget(item.target);
    setPayload(item.payload);
    setPlaceholderCursor(0);
  }, [item.id, item.title, item.target, item.payload]);

  const isColab =
    item.templateId === "GOOGLE_COLAB" || item.targetKind === "COLAB";
  const [colabViewMode, setColabViewMode] = useState<"cells" | "raw">("cells");

  const isDirty =
    title !== item.title || target !== item.target || payload !== item.payload;

  const isStructured = useMemo(() => {
    if (item.templateId === "CUSTOM_TARGET" && item.customOutputType) {
      return (
        CUSTOM_OUTPUT_OPTIONS.find((o) => o.id === item.customOutputType)
          ?.isStructured ?? false
      );
    }
    return TEMPLATE_CATALOG[item.templateId]?.isStructuredCodeOrJson ?? false;
  }, [item.templateId, item.customOutputType]);

  const parsedNotebook: ColabNotebook | null = useMemo(
    () => (isColab ? parseColabNotebook(payload) : null),
    [isColab, payload]
  );

  const handleEditColabCell = (cellIdx: number, nextSourceText: string) => {
    if (!parsedNotebook) return;
    const lines = nextSourceText.split("\n");
    const formattedLines = lines.map((line, i) =>
      i < lines.length - 1 ? `${line}\n` : line
    );
    const updatedNotebook: ColabNotebook = {
      ...parsedNotebook,
      cells: parsedNotebook.cells.map((cell, idx) =>
        idx === cellIdx ? { ...cell, source: formattedLines } : cell
      ),
    };
    setPayload(JSON.stringify(updatedNotebook, null, 2));
  };

  const handleAddColabCell = (cellType: "code" | "markdown") => {
    if (!parsedNotebook) return;
    const newCell =
      cellType === "code"
        ? {
            cell_type: "code" as const,
            metadata: {},
            execution_count: null,
            outputs: [],
            source: ["# Nová Python buňka\n", 'print("DOME CORE")'],
          }
        : {
            cell_type: "markdown" as const,
            metadata: {},
            source: ["## Nová poznámka\n", "Popis kroku…"],
          };
    const updatedNotebook: ColabNotebook = {
      ...parsedNotebook,
      cells: [...parsedNotebook.cells, newCell],
    };
    setPayload(JSON.stringify(updatedNotebook, null, 2));
  };

  const handleRemoveColabCell = (cellIdx: number) => {
    if (!parsedNotebook || parsedNotebook.cells.length <= 1) return;
    const updatedNotebook: ColabNotebook = {
      ...parsedNotebook,
      cells: parsedNotebook.cells.filter((_, idx) => idx !== cellIdx),
    };
    setPayload(JSON.stringify(updatedNotebook, null, 2));
  };

  // Live preflight check re-evaluated as user edits target or payload
  const livePreflight = useMemo(
    () => runPreflightCheck(item.templateId, payload, target),
    [item.templateId, payload, target]
  );

  const placeholderLocations = useMemo<PlaceholderLocation[]>(() => {
    const locations: PlaceholderLocation[] = [];
    if (isColab && colabViewMode === "cells" && parsedNotebook) {
      parsedNotebook.cells.forEach((cell, cellIdx) => {
        const cellText = Array.isArray(cell.source)
          ? cell.source.join("")
          : String(cell.source ?? "");
        const regex = new RegExp(PLACEHOLDER_REGEX.source, "g");
        let match: RegExpExecArray | null = regex.exec(cellText);
        while (match) {
          locations.push({
            cellIdx,
            start: match.index,
            end: match.index + match[0].length,
            tag: match[0],
          });
          match = regex.exec(cellText);
        }
      });
      return locations;
    }

    const regex = new RegExp(PLACEHOLDER_REGEX.source, "g");
    let match: RegExpExecArray | null = regex.exec(payload);
    while (match) {
      locations.push({
        cellIdx: -1,
        start: match.index,
        end: match.index + match[0].length,
        tag: match[0],
      });
      match = regex.exec(payload);
    }
    return locations;
  }, [isColab, colabViewMode, parsedNotebook, payload]);

  const unresolvedPlaceholders = useMemo(() => {
    const matches = payload.match(/\[DOPLNIT[^\]]*\]/g);
    return matches ? Array.from(new Set(matches)) : [];
  }, [payload]);

  const handleJumpToNextPlaceholder = () => {
    if (placeholderLocations.length === 0) return;
    const targetLocation =
      placeholderLocations[placeholderCursor % placeholderLocations.length];
    setPlaceholderCursor((prev) => prev + 1);

    const textarea =
      targetLocation.cellIdx >= 0
        ? cellTextareaRefs.current[targetLocation.cellIdx]
        : payloadTextareaRef.current;

    if (!textarea) return;
    textarea.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(targetLocation.start, targetLocation.end);
    }, 60);
  };

  const hasPreflightWarnings =
    livePreflight.missingFields.length > 0 || unresolvedPlaceholders.length > 0;

  const bundleParentTitle =
    typeof item.meta?.bundlePrimaryTitle === "string"
      ? item.meta.bundlePrimaryTitle
      : null;

  return (
    <article className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 space-y-4">
      {/* Unboxed header metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5" />
            Čeká na schválení
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-200">{item.templateLabel}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono text-blue-300">
            {item.targetKind} ({item.fileExtension})
          </span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="font-mono text-slate-400">{item.actionType}</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span className="text-slate-400">
            {item.sourceMode === "gemini" ? "Gemini AI" : "Lokální šablona"}
          </span>
        </div>
        <span className="text-xs font-mono tabular-nums text-slate-400">
          {item.createdAt}
        </span>
      </div>

      {/* Bundle linkage note if part of a Workflow Bundle */}
      {bundleParentTitle && (
        <div className="text-xs text-blue-300/90">
          Navazující krok balíčku k:{" "}
          <span className="font-medium text-blue-200">{bundleParentTitle}</span>
        </div>
      )}

      {/* Editable Title & Target */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label
            htmlFor={`queue-title-${item.id}`}
            className="block text-xs font-medium text-slate-400 mb-1"
          >
            Název akce
          </label>
          <input
            id={`queue-title-${item.id}`}
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3 py-2 text-sm font-medium text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
        <div>
          <label
            htmlFor={`queue-target-${item.id}`}
            className="block text-xs font-medium text-slate-400 mb-1"
          >
            Cíl / soubor ({item.fileExtension})
          </label>
          <input
            id={`queue-target-${item.id}`}
            type="text"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17]/90 px-3 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {item.summary && (
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          {item.summary}
        </p>
      )}

      {/* Live Preflight Status & Placeholder Guard */}
      {hasPreflightWarnings ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs sm:text-sm text-amber-200 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <FileWarning className="h-4 w-4 text-amber-400 shrink-0" />
              <span>Preflight upozornění — doporučeno doplnit před schválením</span>
            </div>
            <span className="font-mono tabular-nums text-xs text-amber-300">
              {livePreflight.passedCount}/{livePreflight.totalCount}
            </span>
          </div>

          {livePreflight.missingFields.length > 0 && (
            <div className="text-xs text-amber-100/90">
              Chybějící náležitosti: {livePreflight.missingFields.join(", ")}
            </div>
          )}

          {unresolvedPlaceholders.length > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-amber-500/20">
              <div className="text-xs text-amber-100/90 leading-relaxed">
                Nevyplněné zástupné značky ({placeholderLocations.length}×):{" "}
                <span className="font-mono text-amber-200">
                  {unresolvedPlaceholders.join(", ")}
                </span>
              </div>
              {placeholderLocations.length > 0 && (
                <button
                  type="button"
                  onClick={handleJumpToNextPlaceholder}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Přejít na další [DOPLNIT]</span>
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3.5 py-2.5 text-xs text-emerald-300 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Preflight kontrola splněna — všechny klíčové náležitosti jsou přítomny.
          </span>
          <span className="font-mono tabular-nums">
            {livePreflight.passedCount}/{livePreflight.totalCount}
          </span>
        </div>
      )}

      {/* Facts vs Legal/Process/Permissions Notes separation */}
      {(item.verifiedFacts.length > 0 || item.legalOrProcessNotes.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-800/80">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 mb-1.5">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Ověřená fakta (ze zadání a profilu)</span>
            </div>
            {item.verifiedFacts.length > 0 ? (
              <ul className="space-y-1 text-xs text-slate-300 leading-relaxed">
                {item.verifiedFacts.map((fact, idx) => (
                  <li key={idx}>• {fact}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                Žádná konkrétní fakta ze zadání.
              </p>
            )}
          </div>

          <div>
            <div className="text-xs font-semibold text-slate-300 mb-1.5">
              {item.targetKind === "GCP"
                ? "Oprávnění, proměnné a upozornění"
                : "Procesní poznámky a návrhy (k ověření)"}
            </div>
            {item.legalOrProcessNotes.length > 0 ? (
              <ul className="space-y-1 text-xs text-slate-400 leading-relaxed">
                {item.legalOrProcessNotes.map((note, idx) => (
                  <li key={idx}>• {note}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">Bez doplňujících poznámek.</p>
            )}
          </div>
        </div>
      )}

      {/* Payload Editor / Colab Cell Preview */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-slate-400">
              Obsah k odeslání / nasazení {isDirty ? "(neuložené úpravy)" : ""}
            </label>

            {isColab && (
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#0B0F17] border border-slate-800">
                <button
                  type="button"
                  onClick={() => setColabViewMode("cells")}
                  className={`min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    colabViewMode === "cells"
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Buňky ({parsedNotebook ? parsedNotebook.cells.length : 0})
                </button>
                <button
                  type="button"
                  onClick={() => setColabViewMode("raw")}
                  className={`min-h-[44px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    colabViewMode === "raw"
                      ? "bg-blue-600 text-white"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Surový .ipynb JSON
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onCopyText(payload)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Kopírovat</span>
          </button>
        </div>

        {isColab && colabViewMode === "cells" ? (
          parsedNotebook ? (
            <div className="space-y-3">
              {parsedNotebook.cells.map((cell, idx) => {
                const cellText = Array.isArray(cell.source)
                  ? cell.source.join("")
                  : String(cell.source ?? "");
                const isCodeCell = cell.cell_type === "code";
                const cellHasPlaceholder = /\[DOPLNIT[^\]]*\]/.test(cellText);

                return (
                  <div
                    key={idx}
                    className={`rounded-xl border bg-[#0B0F17]/90 p-3 space-y-2 ${
                      cellHasPlaceholder
                        ? "border-amber-500/40"
                        : "border-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="inline-flex flex-wrap items-center gap-1.5 font-medium text-slate-300">
                        {isCodeCell ? (
                          <Code2 className="h-3.5 w-3.5 text-blue-400" />
                        ) : (
                          <FileText className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        <span className="font-mono tabular-nums">
                          Buňka {idx + 1}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{isCodeCell ? "Python kód" : "Markdown"}</span>
                        {cellHasPlaceholder && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-300 font-medium">
                              Obsahuje [DOPLNIT]
                            </span>
                          </>
                        )}
                      </span>
                      {parsedNotebook.cells.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveColabCell(idx)}
                          aria-label={`Odstranit buňku ${idx + 1}`}
                          className="min-h-[44px] inline-flex items-center gap-1 px-2.5 rounded-lg text-xs text-slate-400 hover:text-rose-300 hover:bg-slate-800/70 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Smazat</span>
                        </button>
                      )}
                    </div>
                    <textarea
                      ref={(el) => {
                        cellTextareaRefs.current[idx] = el;
                      }}
                      value={cellText}
                      onChange={(e) => handleEditColabCell(idx, e.target.value)}
                      rows={Math.min(10, Math.max(3, cellText.split("\n").length + 1))}
                      className={`w-full rounded-lg border border-slate-800/80 bg-[#0E1420] p-2.5 text-slate-100 focus:border-blue-500 focus:outline-none resize-y ${
                        isCodeCell
                          ? "font-mono text-xs leading-relaxed"
                          : "text-sm leading-relaxed"
                      }`}
                    />
                  </div>
                );
              })}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddColabCell("code")}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-blue-400" />
                  <span>Přidat buňku kódu</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddColabCell("markdown")}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/60 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Přidat Markdown buňku</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 space-y-2">
              <div className="font-semibold">
                Surový obsah není platný Jupyter Notebook (.ipynb) JSON.
              </div>
              <button
                type="button"
                onClick={() => setColabViewMode("raw")}
                className="min-h-[44px] underline text-rose-100 hover:text-white"
              >
                Otevřít surový JSON a opravit syntaxi
              </button>
            </div>
          )
        ) : (
          <textarea
            ref={payloadTextareaRef}
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            rows={isStructured ? 10 : 8}
            className={`w-full rounded-xl border bg-[#0B0F17]/90 p-3.5 text-slate-100 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-y ${
              unresolvedPlaceholders.length > 0
                ? "border-amber-500/40"
                : "border-slate-700/80"
            } ${
              isStructured
                ? "font-mono text-xs sm:text-sm leading-relaxed"
                : "text-sm leading-relaxed"
            }`}
          />
        )}
      </div>

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            disabled={isDeploying}
            onClick={() => onApproveAndDeploy(item.id, payload, title, target)}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
          >
            <Rocket className="h-4 w-4" />
            <span>
              {isDeploying
                ? "Odesílám na webhook…"
                : webhookConfigured
                  ? "Schválit a nasadit"
                  : "Schválit a uložit lokálně"}
            </span>
          </button>

          <button
            type="button"
            disabled={isDeploying || !isDirty}
            onClick={() => onSaveEdit(item.id, { title, target, payload })}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            {isDirty ? <Save className="h-4 w-4" /> : <Check className="h-4 w-4" />}
            <span>{isDirty ? "Uložit úpravu" : "Uloženo"}</span>
          </button>
        </div>

        <button
          type="button"
          disabled={isDeploying}
          onClick={() => onRequestReject(item)}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/20 disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          <Trash2 className="h-4 w-4" />
          <span>Zamítnout</span>
        </button>
      </div>
    </article>
  );
};

export const QueueView: React.FC<QueueViewProps> = ({
  queue,
  webhookConfigured,
  deployingId,
  onSaveEdit,
  onApproveAndDeploy,
  onRequestReject,
  onGoToPrepare,
  onCopyText,
}) => {
  if (queue.length === 0) {
    return (
      <div className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 p-8 sm:p-12 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-800/80 text-slate-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-base sm:text-lg font-semibold text-slate-100">
          Fronta ke schválení je prázdná
        </h2>
        <p className="mt-1.5 text-sm text-slate-400 max-w-md mx-auto">
          Připrav Colab notebook (.ipynb), Cloud Shell skript, Apps Script, úřední podání nebo vlastní cíl. Vše se nejdříve zobrazí zde k tvé kontrole.
        </p>
        <button
          type="button"
          onClick={onGoToPrepare}
          className="mt-5 min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
        >
          <span>Vytvořit první zadání</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p className="text-sm text-slate-400">
          Položky čekající na tvoje potvrzení před nasazením, zápisem nebo odesláním ({queue.length}).
        </p>
      </div>

      {queue.map((item) => (
        <QueueCard
          key={item.id}
          item={item}
          webhookConfigured={webhookConfigured}
          isDeploying={deployingId === item.id}
          onSaveEdit={onSaveEdit}
          onApproveAndDeploy={onApproveAndDeploy}
          onRequestReject={onRequestReject}
          onCopyText={onCopyText}
        />
      ))}
    </div>
  );
};
