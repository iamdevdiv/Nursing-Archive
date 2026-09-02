import React, { useState } from "react";
import {
  Spinner,
  Alert,
  DarkThemeToggle,
} from "flowbite-react";
import {
  LayoutDashboard,
  FileText,
  KeyRound,
  ShieldCheck,
  LogOut,
  Lock,
  GraduationCap,
  Sparkles,
  Eye,
  EyeOff,
  Smartphone,
} from "lucide-react";
import { Link } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { usePwaInstall } from "../hooks/usePwaInstall";
import DashboardSection from "./sections/DashboardSection";
import PdfManagementSection from "./sections/PdfManagementSection";
import AccessControlSection from "./sections/AccessControlSection";
import SecuritySection from "./sections/SecuritySection";

type AdminTab = "dashboard" | "pdfs" | "access" | "security";

export const AdminLayout: React.FC = () => {
  const {
    isAdminAuthenticated,
    adminLogin,
    adminLogout,
    maintenanceMode,
    loading: authLoading,
  } = useAuth();

  const { isInstallable, isStandalone, installApp } = usePwaInstall();

  const [activeTab, setActiveTab] = useState<AdminTab>("dashboard");
  const [adminPassword, setAdminPassword] = useState("");
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false); // Disabled by default
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);

    try {
      const res = await adminLogin(adminPassword, rememberMe);
      if (res.success) {
        setAdminPassword("");
      } else {
        setLoginError(res.message || "Invalid admin credentials");
      }
    } catch (err: any) {
      setLoginError(err.message || "Login failed");
    } finally {
      setLoggingIn(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fafc] text-slate-900 transition-colors duration-300 dark:bg-[#090d16] dark:text-slate-100">
      {/* Subtle ambient light gradient background */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-50 dark:opacity-40">
        <div className="absolute -top-32 right-10 h-96 w-96 rounded-full bg-gradient-to-tr from-teal-500/20 to-cyan-500/20 blur-[100px] animate-pulse-glow" />
        <div className="absolute top-1/2 -left-32 h-96 w-96 rounded-full bg-gradient-to-br from-indigo-500/15 to-purple-500/15 blur-[110px] animate-pulse-glow" style={{ animationDelay: "2s" }} />
      </div>

      {/* Admin Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 px-3.5 py-2.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090d16]/80 sm:px-8 sm:py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              to="/"
              className="group relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-teal-500 via-teal-600 to-emerald-500 text-white shadow-md shadow-teal-500/25 transition-transform duration-200 active:scale-95 sm:h-10 sm:w-10"
              title="Return to Student Archive"
            >
              <GraduationCap className="h-5 w-5 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                  Nursing Archive Admin Panel
                </h1>
                <span className="rounded-full bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/20 dark:text-rose-400">
                  ADMIN
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5">
            {isAdminAuthenticated && (
              <button
                type="button"
                onClick={adminLogout}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200/80 bg-rose-50/70 px-2.5 py-1.5 text-xs font-bold text-rose-600 shadow-sm transition-all duration-150 hover:bg-rose-100 hover:text-rose-700 active:scale-95 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-900/60"
                title="Log Out"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            )}

            {isInstallable && !isStandalone && (
              <button
                type="button"
                onClick={installApp}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm shadow-teal-500/20 transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95"
                title="Install Nursing Archive App"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
              </button>
            )}

            <div className="rounded-xl border border-slate-200/80 bg-white/80 p-0.5 shadow-sm transition-transform active:scale-95 dark:border-slate-800 dark:bg-slate-900/80">
              <DarkThemeToggle />
            </div>
          </div>
        </div>
      </header>

      {/* Maintenance Mode Active Banner */}
      {isAdminAuthenticated && maintenanceMode && (
        <div className="border-b border-amber-500/30 bg-amber-500/10 px-3.5 py-2 backdrop-blur-md dark:bg-amber-950/40">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300">
              <span className="flex h-2 w-2 rounded-full bg-amber-500 animate-ping" />
              <span className="font-bold">Maintenance Mode is ACTIVE:</span>
              <span className="hidden sm:inline">Regular visitors are currently seeing the Under Maintenance screen.</span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab("security")}
              className="font-bold text-amber-700 underline hover:text-amber-800 dark:text-amber-400 dark:hover:text-amber-300"
            >
              Manage Settings &rarr;
            </button>
          </div>
        </div>
      )}

      {/* Main Admin Content */}
      <main className="relative z-10 mx-auto w-full max-w-7xl flex-1 px-3.5 py-5 sm:px-8 sm:py-7">
        {authLoading ? (
          <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2">
            <Spinner size="lg" color="info" />
            <p className="font-heading text-xs text-slate-500">Checking credentials...</p>
          </div>
        ) : !isAdminAuthenticated ? (
          /* ========================================================================= */
          /* ADMIN LOGIN GATE                                                          */
          /* ========================================================================= */
          <div className="my-auto flex w-full items-center justify-center py-8">
            <div className="relative w-full max-w-md">
              <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-teal-500/30 via-cyan-500/30 to-indigo-500/30 opacity-70 blur-xl transition-all" />

              <div className="relative rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-2xl backdrop-blur-2xl dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-8">
                <div className="text-center">
                  <div className="relative mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-50 to-emerald-100 text-teal-600 shadow-md shadow-teal-500/10 ring-8 ring-teal-50/50 dark:from-teal-950/60 dark:to-emerald-950/40 dark:text-teal-300 dark:ring-teal-950/30 animate-float-gentle">
                    <Lock className="h-8 w-8" />
                    <Sparkles className="absolute -top-1 -right-1 h-4 w-4 text-amber-400 animate-pulse" />
                  </div>
                  <h2 className="font-heading text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    Admin Panel Login
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Enter master administrator password to manage curriculum documents and access settings.
                  </p>
                </div>

                {loginError && (
                  <Alert color="failure" className="mt-4 rounded-xl text-xs">
                    {loginError}
                  </Alert>
                )}

                <form onSubmit={handleAdminLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="adminPassword" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Master Password
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                        <Lock className="h-4 w-4 text-slate-400" />
                      </div>
                      <input
                        id="adminPassword"
                        type={showAdminPassword ? "text" : "password"}
                        placeholder="Enter master password..."
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        required
                        autoFocus
                        className="h-11 w-full rounded-xl border border-slate-300/90 bg-slate-50/80 pl-10 pr-10 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900 dark:focus:ring-teal-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowAdminPassword(!showAdminPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
                        tabIndex={-1}
                        title={showAdminPassword ? "Hide password" : "Show password"}
                      >
                        {showAdminPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Remember Me for 30 Days Checkbox (Disabled/Unchecked by default) */}
                  <div className="flex items-center">
                    <label
                      htmlFor="adminRememberMe"
                      className="flex cursor-pointer select-none items-center gap-2 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    >
                      <input
                        id="adminRememberMe"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800"
                      />
                      <span>Remember me for 30 days</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={loggingIn || !adminPassword}
                    className="group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-teal-500 via-teal-600 to-emerald-600 font-heading font-bold text-white shadow-lg shadow-teal-500/30 transition-all duration-200 hover:from-teal-600 hover:via-teal-700 hover:to-emerald-700 active:scale-[0.98] disabled:opacity-50"
                  >
                    {loggingIn ? (
                      <div className="flex items-center gap-2">
                        <Spinner size="sm" />
                        <span>Authenticating...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <ShieldCheck className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
                        <span>Enter Admin Dashboard</span>
                      </div>
                    )}
                  </button>
                </form>

                <div className="mt-4 text-center">
                  <Link
                    to="/"
                    className="text-xs font-semibold text-slate-500 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 transition-colors"
                  >
                    &larr; Back to Student Archive
                  </Link>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* AUTHENTICATED ADMIN SECTIONS                                              */
          /* ========================================================================= */
          <div className="space-y-4 sm:space-y-5">
            {/* Section Tabs Navigation (Mobile Swipeable / Desktop Responsive) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar rounded-2xl border border-slate-200/80 bg-white/90 p-1.5 shadow-sm backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/90">
              <button
                type="button"
                onClick={() => setActiveTab("dashboard")}
                className={`flex flex-1 min-w-[105px] sm:min-w-[120px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 ${
                  activeTab === "dashboard"
                    ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <LayoutDashboard className="h-4 w-4" />
                <span className="font-heading">Dashboard</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("pdfs")}
                className={`flex flex-1 min-w-[115px] sm:min-w-[130px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 ${
                  activeTab === "pdfs"
                    ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <FileText className="h-4 w-4" />
                <span className="font-heading">PDFs &amp; Upload</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("access")}
                className={`flex flex-1 min-w-[115px] sm:min-w-[130px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 ${
                  activeTab === "access"
                    ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <KeyRound className="h-4 w-4" />
                <span className="font-heading">Access &amp; Users</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("security")}
                className={`flex flex-1 min-w-[100px] sm:min-w-[120px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold transition-all duration-200 active:scale-95 ${
                  activeTab === "security"
                    ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                <ShieldCheck className="h-4 w-4" />
                <span className="font-heading">Security</span>
              </button>
            </div>

            {/* Render Active Section */}
            <div>
              {activeTab === "dashboard" && (
                <DashboardSection
                  onNavigateToUpload={() => setActiveTab("pdfs")}
                  onNavigateToAccess={() => setActiveTab("access")}
                  onNavigateToSecurity={() => setActiveTab("security")}
                />
              )}
              {activeTab === "pdfs" && <PdfManagementSection />}
              {activeTab === "access" && <AccessControlSection />}
              {activeTab === "security" && <SecuritySection />}
            </div>
          </div>
        )}
      </main>

      {/* Admin Footer */}
      <footer className="relative z-10 border-t border-slate-200/70 bg-white/50 py-3.5 text-xs text-slate-500 backdrop-blur-md dark:border-slate-800/70 dark:bg-[#090d16]/50 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-3.5 sm:px-8">
          <div className="text-[11px] sm:text-xs">
            &copy; {new Date().getFullYear()} Nursing Archive. All rights reserved.
          </div>
          <div className="flex items-center gap-1 text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
            <ShieldCheck className="h-3 w-3" />
            <span>Admin Control Panel</span>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default AdminLayout;
