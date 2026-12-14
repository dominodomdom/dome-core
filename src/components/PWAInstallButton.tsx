import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsInstalled(isStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") {
      setIsInstalled(true);
      setDeferredPrompt(null);
    }
  };

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={handleInstall}
        className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-blue-500/35 bg-blue-600/15 text-xs font-medium text-blue-200 hover:bg-blue-600/25 transition-colors whitespace-nowrap ${
          compact ? "px-3" : "w-full px-3.5"
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Nainstalovat aplikaci</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={`min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-slate-800/60 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap ${
            compact ? "px-3" : "w-full px-3.5"
          }`}
        >
          <Share className="h-3.5 w-3.5 shrink-0" />
          <span>Přidat na plochu</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          >
            <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-[#111827] p-5 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src="/icons/icon-180.png"
                    alt="DOME CORE"
                    className="h-11 w-11 rounded-xl border border-slate-700/80 shrink-0"
                  />
                  <div>
                    <h3
                      id="ios-install-title"
                      className="text-sm font-semibold text-slate-100"
                    >
                      Instalace DOME CORE na iPhone / iPad
                    </h3>
                    <p className="text-xs text-slate-400">
                      Spouštění jako samostatná aplikace
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Zavřít návod"
                  className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <ol className="space-y-2 text-xs text-slate-300 leading-relaxed list-decimal list-inside">
                <li>
                  V liště prohlížeče Safari klepni na tlačítko{" "}
                  <strong className="text-white">Sdílet</strong>.
                </li>
                <li>
                  Vyber možnost{" "}
                  <strong className="text-white">Přidat na plochu</strong>.
                </li>
                <li>
                  Potvrď klepnutím na <strong className="text-white">Přidat</strong>.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="min-h-[44px] w-full rounded-xl bg-blue-600 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Rozumím
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
