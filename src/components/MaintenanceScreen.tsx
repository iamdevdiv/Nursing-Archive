import React, { useState } from "react";
import {
  Wrench,
  Sparkles,
  ShieldCheck,
  RefreshCw,
  GraduationCap,
  Activity,
  Clock,
} from "lucide-react";
import { DarkThemeToggle } from "flowbite-react";

interface MaintenanceScreenProps {
  message?: string;
  onRefresh?: () => Promise<void> | void;
}

export const MaintenanceScreen: React.FC<MaintenanceScreenProps> = ({
  message,
  onRefresh,
}) => {
  const [refreshing, setRefreshing] = useState(false);

  const handleRefreshClick = async () => {
    setRefreshing(true);
    try {
      if (onRefresh) {
        await onRefresh();
      } else {
        window.location.reload();
      }
    } finally {
      setTimeout(() => setRefreshing(false), 600);
    }
  };

  const defaultMessage =
    "Nursing Archive is currently undergoing scheduled maintenance and document optimization. Please check back shortly.";

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fafc] text-slate-900 transition-colors duration-300 dark:bg-[#090d16] dark:text-slate-100">
      {/* Ambient background glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-60 dark:opacity-40">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 h-[500px] w-[500px] rounded-full bg-gradient-to-tr from-amber-500/20 via-orange-500/20 to-teal-500/20 blur-[130px] animate-pulse-glow" />
        <div
          className="absolute bottom-0 right-10 h-80 w-80 rounded-full bg-gradient-to-br from-teal-500/15 to-cyan-500/15 blur-[120px] animate-pulse-glow"
          style={{ animationDelay: "2.5s" }}
        />
      </div>

      {/* Top Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 px-3.5 py-2.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090d16]/80 sm:px-8 sm:py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-600 text-white shadow-md shadow-amber-500/20 sm:h-10 sm:w-10">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-heading text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  Nursing Archive
                </span>
                <span className="flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide text-amber-600 ring-1 ring-amber-500/30 dark:bg-amber-500/20 dark:text-amber-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                  MAINTENANCE
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-white/80 p-0.5 shadow-sm transition-transform active:scale-95 dark:border-slate-800 dark:bg-slate-900/80">
              <DarkThemeToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Main Hero Card */}
      <main className="relative z-10 mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-4 py-8 sm:py-12">
        <div className="relative w-full">
          {/* Glowing gradient background border */}
          <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-amber-500/30 via-orange-500/25 to-teal-500/30 opacity-80 blur-xl" />

          <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-white/95 p-6 shadow-2xl backdrop-blur-2xl dark:border-slate-800/90 dark:bg-slate-900/95 sm:p-10">
            {/* Top Icon Badge */}
            <div className="text-center">
              <div className="relative mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-amber-100 via-orange-50 to-amber-50 text-amber-600 shadow-xl shadow-amber-500/10 ring-8 ring-amber-50/70 dark:from-amber-950/70 dark:via-slate-900 dark:to-orange-950/50 dark:text-amber-400 dark:ring-amber-950/40 animate-float-gentle">
                <Wrench className="h-10 w-10 transition-transform hover:rotate-45 duration-300" />
                <Sparkles className="absolute -top-1 -right-1 h-5 w-5 text-amber-500 animate-pulse" />
                <Activity className="absolute -bottom-1 -left-1 h-4 w-4 text-orange-500 animate-pulse" />
              </div>

              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-50/80 px-3.5 py-1 text-xs font-bold text-amber-700 dark:border-amber-500/30 dark:bg-amber-950/40 dark:text-amber-300">
                <Clock className="h-3.5 w-3.5 text-amber-500" />
                <span>Scheduled Maintenance in Progress</span>
              </div>

              <h2 className="mt-3.5 font-heading text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                Under Maintenance
              </h2>

              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                {message || defaultMessage}
              </p>
            </div>

            {/* Status Checklist Card */}
            <div className="mt-8 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800/80 dark:bg-slate-800/50 sm:p-5">
              <h4 className="font-heading text-xs font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Maintenance Overview
              </h4>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="flex items-center gap-2.5 rounded-xl bg-white p-3 shadow-xs dark:bg-slate-900/80">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      System Upgrades
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      In Progress
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl bg-white p-3 shadow-xs dark:bg-slate-900/80">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      Archive Storage
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      Safe &amp; Protected
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 rounded-xl bg-white p-3 shadow-xs dark:bg-slate-900/80">
                  <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      Uptime Status
                    </p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500">
                      Resuming Soon
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-7 flex flex-col items-center justify-center">
              <button
                type="button"
                onClick={handleRefreshClick}
                disabled={refreshing}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 px-8 font-heading text-xs font-bold text-white shadow-md shadow-amber-500/20 transition-all hover:from-amber-600 hover:to-orange-600 hover:shadow-lg hover:shadow-amber-500/30 active:scale-95 disabled:opacity-50 sm:w-auto"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
                <span>
                  {refreshing ? "Checking Status..." : "Check Status & Refresh"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-slate-200/60 bg-white/40 py-4 text-center text-xs text-slate-400 backdrop-blur-sm dark:border-slate-800/60 dark:bg-slate-900/40 dark:text-slate-500">
        <p>Nursing Archive &bull; Academic Resource Management</p>
      </footer>
    </div>
  );
};

export default MaintenanceScreen;
