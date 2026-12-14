import React, { useEffect, useRef, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  AlertCircle,
} from "lucide-react";
import type { DomeCoreState, UserProfile, WebhookDispatchOutcome } from "../types";
import { DEFAULT_WEBHOOK_URL } from "../lib/templates";

interface SettingsViewProps {
  state: DomeCoreState;
  geminiAvailable: boolean;
  isTestingWebhook: boolean;
  lastPingOutcome: WebhookDispatchOutcome | null;
  onSaveSettings: (updates: {
    webhookUrl: string;
    webhookToken: string;
    serverProxyUrl: string;
    useServerProxy: boolean;
    profile: UserProfile;
  }) => void;
  onTestWebhook: (
    webhookUrl: string,
    token: string,
    useServerProxy: boolean,
    serverProxyUrl: string
  ) => void;
  onExportJson: () => void;
  onImportJson: (rawJson: string) => void;
  onImportError: (message: string) => void;
  onRequestReset: () => void;
}

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;

export const SettingsView: React.FC<SettingsViewProps> = ({
  state,
  geminiAvailable,
  isTestingWebhook,
  lastPingOutcome,
  onSaveSettings,
  onTestWebhook,
  onExportJson,
  onImportJson,
  onImportError,
  onRequestReset,
}) => {
  const [webhookUrl, setWebhookUrl] = useState(state.webhookUrl);
  const [webhookToken, setWebhookToken] = useState(state.webhookToken);
  const [serverProxyUrl, setServerProxyUrl] = useState(
    state.serverProxyUrl || "/api/webhook/dispatch"
  );
  const [useServerProxy, setUseServerProxy] = useState(state.useServerProxy);
  const [showToken, setShowToken] = useState(false);
  const [profile, setProfile] = useState<UserProfile>(state.profile);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setWebhookUrl(state.webhookUrl);
    setWebhookToken(state.webhookToken);
    setServerProxyUrl(state.serverProxyUrl || "/api/webhook/dispatch");
    setUseServerProxy(state.useServerProxy);
    setProfile(state.profile);
  }, [
    state.webhookUrl,
    state.webhookToken,
    state.serverProxyUrl,
    state.useServerProxy,
    state.profile,
  ]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      webhookUrl: webhookUrl.trim(),
      webhookToken: webhookToken.trim(),
      serverProxyUrl: serverProxyUrl.trim() || "/api/webhook/dispatch",
      useServerProxy,
      profile: {
        name: profile.name.trim(),
        ds: profile.ds.trim(),
        address: profile.address.trim(),
        contact: profile.contact.trim(),
        rules: profile.rules.trim(),
      },
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      onImportError("Soubor zálohy je příliš velký (maximum je 5 MB).");
      e.target.value = "";
      return;
    }
    const text = await file.text();
    onImportJson(text);
    e.target.value = "";
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Webhook & Transport Settings */}
      <section className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base sm:text-lg font-semibold text-slate-100">
              Google Apps Script Webhook
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              Cílový endpoint pro schválená nasazení a zápisy.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            AI engine:{" "}
            <strong className="text-slate-200">
              {geminiAvailable ? "Gemini aktivní na serveru" : "Pouze lokální šablony"}
            </strong>
          </span>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label
              htmlFor="webhookUrlInput"
              className="text-xs font-medium text-slate-300"
            >
              Webhook URL
            </label>
            <button
              type="button"
              onClick={() => setWebhookUrl(DEFAULT_WEBHOOK_URL)}
              className="min-h-[44px] px-2 text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Výchozí Apps Script URL</span>
            </button>
          </div>
          <input
            id="webhookUrlInput"
            type="url"
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://script.google.com/macros/s/.../exec"
            className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 font-mono text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="webhookTokenInput"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Volitelný Token webhooku (BRIDGE_TOKEN)
            </label>
            <div className="relative">
              <input
                id="webhookTokenInput"
                type={showToken ? "text" : "password"}
                value={webhookToken}
                onChange={(e) => setWebhookToken(e.target.value)}
                placeholder="Volitelné ověření v těle požadavku"
                className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] pl-3.5 pr-12 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowToken((prev) => !prev)}
                aria-label={showToken ? "Skrýt token" : "Zobrazit token"}
                className="min-h-[44px] min-w-[44px] absolute right-0 top-0 flex items-center justify-center text-slate-400 hover:text-slate-200"
              >
                {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300 mb-1.5">
              Způsob odeslání požadavku
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0B0F17] border border-slate-800">
              <button
                type="button"
                onClick={() => setUseServerProxy(true)}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  useServerProxy
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Server proxy
              </button>
              <button
                type="button"
                onClick={() => setUseServerProxy(false)}
                className={`min-h-[44px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  !useServerProxy
                    ? "bg-blue-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Přímo prohlížečem
              </button>
            </div>
          </div>
        </div>

        {useServerProxy && (
          <div>
            <label
              htmlFor="serverProxyUrlInput"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Endpoint server proxy (výchozí /api/webhook/dispatch)
            </label>
            <input
              id="serverProxyUrlInput"
              type="text"
              value={serverProxyUrl}
              onChange={(e) => setServerProxyUrl(e.target.value)}
              placeholder="/api/webhook/dispatch"
              className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 font-mono text-xs sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        )}

        {/* Test Webhook Connection */}
        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={isTestingWebhook || !webhookUrl.trim()}
            onClick={() =>
              onTestWebhook(
                webhookUrl.trim(),
                webhookToken.trim(),
                useServerProxy,
                serverProxyUrl.trim() || "/api/webhook/dispatch"
              )
            }
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2 text-xs sm:text-sm font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Activity className="h-4 w-4" />
            <span>{isTestingWebhook ? "Testuji spojení…" : "Otestovat webhook (PING)"}</span>
          </button>

          {lastPingOutcome && (
            <div className="flex items-center gap-2 text-xs">
              {lastPingOutcome.ok ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  Spojení OK · HTTP {lastPingOutcome.status} ·{" "}
                  <span className="font-mono tabular-nums">{lastPingOutcome.durationMs} ms</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-rose-300 font-medium">
                  <AlertCircle className="h-4 w-4" />
                  Chyba: {lastPingOutcome.error || `HTTP ${lastPingOutcome.status}`}
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* User Profile */}
      <section className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 space-y-4">
        <div className="pb-3 border-b border-slate-800/80">
          <h2 className="text-base sm:text-lg font-semibold text-slate-100">
            Osobní profil podatele
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Automaticky se doplňuje do hlaviček úředních podání, omluv a skriptů.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profileName" className="block text-xs font-medium text-slate-300 mb-1.5">
              Jméno a příjmení
            </label>
            <input
              id="profileName"
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="profileDs" className="block text-xs font-medium text-slate-300 mb-1.5">
              ID datové schránky
            </label>
            <input
              id="profileDs"
              type="text"
              value={profile.ds}
              onChange={(e) => setProfile({ ...profile, ds: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 font-mono text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="profileAddr" className="block text-xs font-medium text-slate-300 mb-1.5">
              Doručovací adresa
            </label>
            <input
              id="profileAddr"
              type="text"
              value={profile.address}
              onChange={(e) => setProfile({ ...profile, address: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="profileContact" className="block text-xs font-medium text-slate-300 mb-1.5">
              Telefon / e-mail
            </label>
            <input
              id="profileContact"
              type="text"
              value={profile.contact}
              onChange={(e) => setProfile({ ...profile, contact: e.target.value })}
              className="w-full min-h-[44px] rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2 text-sm text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="profileRules" className="block text-xs font-medium text-slate-300 mb-1.5">
            Klíčová pravidla a souvislosti (kontext pro návrhy)
          </label>
          <textarea
            id="profileRules"
            rows={3}
            value={profile.rules}
            onChange={(e) => setProfile({ ...profile, rules: e.target.value })}
            className="w-full rounded-xl border border-slate-700/80 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-slate-100 focus:border-blue-500 focus:outline-none resize-y"
          />
        </div>
      </section>

      {/* Save, Export, Import, Reset */}
      <div className="rounded-2xl bg-[#111827]/85 backdrop-blur-md border border-slate-800/90 shadow-lg shadow-black/20 p-4 sm:p-6 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
          <button
            type="submit"
            className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 transition-colors whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            <span>Uložit nastavení</span>
          </button>

          <button
            type="button"
            onClick={onExportJson}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Exportovat JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/70 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            <span>Importovat JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={onRequestReset}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-300 hover:bg-rose-500/20 transition-colors whitespace-nowrap"
        >
          <Trash2 className="h-4 w-4" />
          <span>Resetovat data</span>
        </button>
      </div>
    </form>
  );
};
