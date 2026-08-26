import React, { useState, useEffect } from "react";
import { Download, Share, PlusSquare, X, Sparkles } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: "accepted" | "dismissed";
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_KEY = "nursing_archive_pwa_dismissed_until";

export const PwaInstallPrompt: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);
  const [showIosInstructions, setShowIosInstructions] = useState(false);

  useEffect(() => {
    // 1. Check if already installed & running as standalone PWA
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as any).standalone === true;
      setIsStandalone(isStandaloneMode);
      return isStandaloneMode;
    };

    if (checkStandalone()) return;

    // 2. Check if user dismissed prompt recently
    const dismissedUntil = localStorage.getItem(DISMISS_KEY);
    if (dismissedUntil && Number(dismissedUntil) > Date.now()) {
      return;
    }

    // 3. Detect iOS Safari
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isSafari =
      /safari/.test(userAgent) &&
      !/chrome|crios|fxios|edgios|opr\//.test(userAgent);

    if (isIosDevice && isSafari) {
      setIsIos(true);
      // Wait 3 seconds before displaying subtle prompt on iOS
      const timer = setTimeout(() => {
        setShowPrompt(true);
      }, 3000);
      return () => clearTimeout(timer);
    }

    // 4. Chrome / Edge / Android beforeinstallprompt
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // 5. Hide if app installed
    const handleAppInstalled = () => {
      setShowPrompt(false);
      setDeferredPrompt(null);
    };
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIos) {
      setShowIosInstructions(true);
      return;
    }

    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setShowPrompt(false);
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.error("PWA install error:", err);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setShowIosInstructions(false);
    // Dismiss for 7 days
    const nextWeek = Date.now() + 7 * 24 * 60 * 60 * 1000;
    localStorage.setItem(DISMISS_KEY, String(nextWeek));
  };

  if (isStandalone || !showPrompt) return null;

  return (
    <>
      {/* Floating Installation Banner */}
      <div className="fixed bottom-5 left-4 right-4 z-50 mx-auto max-w-md animate-slideUp">
        <div className="relative overflow-hidden rounded-2xl border border-teal-500/30 bg-slate-900/95 p-4 text-white shadow-2xl backdrop-blur-xl ring-1 ring-white/10 dark:border-teal-500/40 dark:bg-slate-950/95">
          {/* Subtle glowing ambient gradient */}
          <div className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-teal-500/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-emerald-500/20 blur-2xl" />

          <div className="relative flex items-center gap-3.5">
            {/* App Icon */}
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-emerald-600 shadow-md shadow-teal-500/25">
              <img
                src="/icons/icon.svg"
                alt="Nursing Archive App"
                className="h-8 w-8 object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = "none";
                }}
              />
            </div>

            {/* App Info */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h4 className="truncate font-heading text-sm font-bold text-white">
                  Nursing Archive
                </h4>
                <span className="flex items-center gap-0.5 rounded-full bg-teal-500/20 px-1.5 py-0.5 text-[9px] font-bold text-teal-300">
                  <Sparkles className="h-2.5 w-2.5" /> App
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-slate-300">
                Install for offline access & faster loading
              </p>
            </div>

            {/* Close / Dismiss */}
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
              title="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Action Row */}
          <div className="mt-3.5 flex items-center justify-end gap-2 border-t border-white/10 pt-3">
            <button
              type="button"
              onClick={handleDismiss}
              className="rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-400 hover:text-white transition-colors"
            >
              Maybe Later
            </button>

            <button
              type="button"
              onClick={handleInstallClick}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-1.5 text-xs font-bold text-white shadow-md shadow-teal-500/25 transition-all hover:from-teal-600 hover:to-emerald-600 hover:shadow-lg active:scale-95"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Install App</span>
            </button>
          </div>
        </div>
      </div>

      {/* iOS Instructions Modal */}
      {showIosInstructions && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="relative w-full max-w-sm overflow-hidden rounded-3xl border border-teal-500/30 bg-slate-900 p-6 text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400">
                  <Download className="h-4 w-4" />
                </div>
                <h3 className="font-heading text-sm font-bold">
                  Install on iOS Safari
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowIosInstructions(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5 text-xs text-slate-300">
              <div className="flex items-start gap-3 rounded-2xl bg-slate-800/60 p-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400">
                  <Share className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-white">1. Tap the Share button</p>
                  <p className="text-[11px] text-slate-400">
                    Located in Safari's bottom toolbar
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-2xl bg-slate-800/60 p-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-teal-500/20 text-teal-400">
                  <PlusSquare className="h-4 w-4" />
                </div>
                <div>
                  <p className="font-semibold text-white">
                    2. Select "Add to Home Screen"
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Scroll down the share sheet and tap Add
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowIosInstructions(false)}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 py-2.5 text-xs font-bold text-white shadow-md shadow-teal-500/25 hover:from-teal-600 hover:to-emerald-600 transition-all"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
