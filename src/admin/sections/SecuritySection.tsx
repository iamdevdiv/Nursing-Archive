import React, { useState } from "react";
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
} from "lucide-react";

import api from "../../services/api";

export const SecuritySection: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
          Admin Security &amp; Master Password
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          Change the administrator password used to access the admin panel.
        </p>
      </div>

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
