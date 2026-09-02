import React, { useState, useEffect } from "react";
import {
  Spinner,
  Alert,
} from "flowbite-react";
import {
  ShieldCheck,
  Lock,
  KeyRound,
  CheckCircle,
  AlertCircle,
  Eye,
  EyeOff,
  Wrench,
  AlertTriangle,
  Sparkles,
  Save,
  Check,
} from "lucide-react";

import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export const SecuritySection: React.FC = () => {
  const { maintenanceMode, maintenanceMessage, setMaintenanceModeState, refreshAuthMode } =
    useAuth();

  // Maintenance state
  const [mMode, setMMode] = useState<boolean>(maintenanceMode);
  const [mMessage, setMMessage] = useState<string>(maintenanceMessage);
  const [mSaving, setMSaving] = useState(false);
  const [mSuccessMsg, setMSuccessMsg] = useState<string | null>(null);
  const [mErrorMsg, setMErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setMMode(maintenanceMode);
    setMMessage(maintenanceMessage);
  }, [maintenanceMode, maintenanceMessage]);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleMaintenanceToggle = async (newVal: boolean) => {
    setMMode(newVal);
    setMSaving(true);
    setMErrorMsg(null);
    setMSuccessMsg(null);

    try {
      const res = await api.put("/admin/maintenance", {
        maintenanceMode: newVal,
        maintenanceMessage: mMessage,
      });

      if (res.data.success) {
        setMaintenanceModeState(newVal, mMessage);
        setMSuccessMsg(
          newVal
            ? "Maintenance mode activated! Visitors will now see the Under Maintenance screen."
            : "Maintenance mode deactivated! Archive is now fully accessible to users."
        );
        refreshAuthMode();
      }
    } catch (err: any) {
      setMMode(!newVal);
      setMErrorMsg(err.response?.data?.message || "Failed to update maintenance settings");
    } finally {
      setMSaving(false);
    }
  };

  const handleSaveMaintenanceMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setMSaving(true);
    setMErrorMsg(null);
    setMSuccessMsg(null);

    try {
      const res = await api.put("/admin/maintenance", {
        maintenanceMode: mMode,
        maintenanceMessage: mMessage,
      });

      if (res.data.success) {
        setMaintenanceModeState(mMode, mMessage);
        setMSuccessMsg("Maintenance announcement message saved successfully!");
        refreshAuthMode();
      }
    } catch (err: any) {
      setMErrorMsg(err.response?.data?.message || "Failed to save maintenance message");
    } finally {
      setMSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (newPassword.length < 6) {
      setErrorMsg("New password must be at least 6 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirm password do not match");
      return;
    }

    setSubmitting(true);

    try {
      const res = await api.put("/admin/change-password", {
        currentPassword,
        newPassword,
      });

      if (res.data.success) {
        setSuccessMsg("Admin master password changed successfully!");
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch (err: any) {
      setErrorMsg(
        err.response?.data?.message || "Failed to update admin password"
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Password strength calculation
  const getStrengthScore = (pass: string) => {
    if (!pass) return 0;
    let score = 0;
    if (pass.length >= 6) score++;
    if (pass.length >= 10) score++;
    if (/[A-Z]/.test(pass)) score++;
    if (/[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;
    return score;
  };

  const strength = getStrengthScore(newPassword);

  return (
    <div className="mx-auto max-w-xl space-y-4 sm:space-y-5">
      <div className="border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
        <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
          System Status &amp; Admin Security
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          Control archive availability mode, maintenance messages, and administrator credentials.
        </p>
      </div>

      {/* ========================================================================= */}
      {/* 1. MAINTENANCE MODE TOGGLE CARD                                           */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                mMode
                  ? "bg-amber-500/15 text-amber-600 dark:bg-amber-500/25 dark:text-amber-400"
                  : "bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400"
              }`}
            >
              <Wrench className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                  Maintenance Mode
                </h4>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                    mMode
                      ? "bg-amber-500/15 text-amber-700 ring-1 ring-amber-500/30 dark:bg-amber-500/20 dark:text-amber-300"
                      : "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/30 dark:bg-emerald-500/20 dark:text-emerald-300"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      mMode ? "bg-amber-500 animate-ping" : "bg-emerald-500"
                    }`}
                  />
                  {mMode ? "ACTIVE (OFFLINE)" : "DISABLED (LIVE)"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {mMode
                  ? "Users see the Under Maintenance screen. Admin panel stays accessible."
                  : "Archive is publicly accessible to students."}
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <div className="relative inline-flex items-center">
            <input
              type="checkbox"
              id="maintenance-toggle"
              checked={mMode}
              disabled={mSaving}
              onChange={(e) => handleMaintenanceToggle(e.target.checked)}
              className="peer sr-only"
            />
            <label
              htmlFor="maintenance-toggle"
              className="peer h-6 w-11 cursor-pointer rounded-full bg-slate-200 transition-colors after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-amber-500 peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none dark:bg-slate-700 dark:after:border-slate-600"
            />
          </div>
        </div>

        {mSuccessMsg && (
          <Alert
            color="success"
            icon={CheckCircle}
            onDismiss={() => setMSuccessMsg(null)}
            className="mt-3.5 rounded-xl text-xs"
          >
            {mSuccessMsg}
          </Alert>
        )}

        {mErrorMsg && (
          <Alert
            color="failure"
            icon={AlertCircle}
            onDismiss={() => setMErrorMsg(null)}
            className="mt-3.5 rounded-xl text-xs"
          >
            {mErrorMsg}
          </Alert>
        )}

        {/* Maintenance Message Form */}
        <form onSubmit={handleSaveMaintenanceMessage} className="mt-4 space-y-3">
          <div>
            <label
              htmlFor="maintenanceMessage"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Public Maintenance Announcement Message
            </label>
            <textarea
              id="maintenanceMessage"
              rows={2}
              value={mMessage}
              onChange={(e) => setMMessage(e.target.value)}
              placeholder="e.g. Nursing Archive is undergoing scheduled updates..."
              className="w-full rounded-xl border border-slate-300/80 bg-slate-50/80 p-3 text-xs font-medium text-slate-900 transition-all focus:border-amber-500 focus:bg-white focus:ring-4 focus:ring-amber-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-amber-500 dark:focus:bg-slate-900"
            />
            <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500">
              This message is displayed directly to visitors when maintenance mode is active.
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400 dark:text-slate-500">
              Admin routes (<code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-slate-800">/admin</code>) remain always available.
            </span>

            <button
              type="submit"
              disabled={mSaving || !mMessage.trim()}
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-sm shadow-amber-500/20 transition-all hover:from-amber-600 hover:to-orange-600 active:scale-95 disabled:opacity-50"
            >
              {mSaving ? (
                <>
                  <Spinner size="xs" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  <span>Save Message</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* 2. MASTER PASSWORD CARD                                                   */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800/80">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              Change Master Password
            </h4>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Current password required to confirm changes.
            </p>
          </div>
        </div>

        {successMsg && (
          <Alert
            color="success"
            icon={CheckCircle}
            onDismiss={() => setSuccessMsg(null)}
            className="mt-3 rounded-xl text-xs"
          >
            {successMsg}
          </Alert>
        )}

        {errorMsg && (
          <Alert
            color="failure"
            icon={AlertCircle}
            onDismiss={() => setErrorMsg(null)}
            className="mt-3 rounded-xl text-xs"
          >
            {errorMsg}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label htmlFor="currentPass" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Current Admin Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Lock className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="currentPass"
                type={showPasswords ? "text" : "password"}
                placeholder="Enter current password..."
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label htmlFor="newPass" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              New Admin Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <KeyRound className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="newPass"
                type={showPasswords ? "text" : "password"}
                placeholder="At least 6 characters..."
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              />
            </div>

            {/* Password Strength Meter */}
            {newPassword && (
              <div className="mt-2.5">
                <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      strength <= 2
                        ? "w-1/3 bg-rose-500"
                        : strength <= 3
                        ? "w-2/3 bg-amber-500"
                        : "w-full bg-emerald-500"
                    }`}
                  />
                </div>
                <span className="mt-1 block text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                  {strength <= 2
                    ? "Weak password"
                    : strength <= 3
                    ? "Moderate strength"
                    : "Strong password"}
                </span>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="confirmPass" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Confirm New Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <KeyRound className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="confirmPass"
                type={showPasswords ? "text" : "password"}
                placeholder="Re-enter new password..."
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setShowPasswords(!showPasswords)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-400 transition-colors active:scale-95"
            >
              {showPasswords ? (
                <EyeOff className="h-3.5 w-3.5" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{showPasswords ? "Hide" : "Show"} passwords</span>
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                !currentPassword ||
                !newPassword ||
                !confirmPassword
              }
              className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-5 text-sm font-bold text-white shadow-md shadow-teal-500/20 transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
            >
              {submitting ? (
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span>Updating...</span>
                </div>
              ) : (
                "Update Password"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SecuritySection;
