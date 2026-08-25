import React, { useState, useEffect } from "react";
import {
  Spinner,
  Alert,
} from "flowbite-react";
import {
  KeyRound,
  Users,
  UserPlus,
  Lock,
  Trash2,
  Sparkles,
  Search,
  CheckCircle,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  ShieldAlert,
  X,
} from "lucide-react";

import api, { UserItem } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatUploadDate } from "../../utils/dateFormatter";

export const AccessControlSection: React.FC = () => {
  const { authMode, refreshAuthMode } = useAuth();

  // Mode state
  const [selectedMode, setSelectedMode] = useState<"universal" | "user_based">(
    authMode
  );
  const [modeSuccess, setModeSuccess] = useState<string | null>(null);
  const [modeError, setModeError] = useState<string | null>(null);

  // Universal Password Form State
  const [newUniversalPass, setNewUniversalPass] = useState("");
  const [universalSubmitting, setUniversalSubmitting] = useState(false);
  const [universalSuccess, setUniversalSuccess] = useState<string | null>(null);
  const [universalError, setUniversalError] = useState<string | null>(null);

  // Add User Form State
  const [newUserId, setNewUserId] = useState("");
  const [newUserPass, setNewUserPass] = useState("");
  const [newUserName, setNewUserName] = useState("");
  const [userSubmitting, setUserSubmitting] = useState(false);
  const [userSuccess, setUserSuccess] = useState<string | null>(null);
  const [userError, setUserError] = useState<string | null>(null);

  // Auto-generate State
  const [batchPrefix, setBatchPrefix] = useState("NUR");
  const [batchCount, setBatchCount] = useState(5);
  const [batchPassword, setBatchPassword] = useState("student123");
  const [batchSubmitting, setBatchSubmitting] = useState(false);
  const [generatedBatch, setGeneratedBatch] = useState<any[] | null>(null);

  // Users List State
  const [usersList, setUsersList] = useState<UserItem[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState("");

  // Reset Password Modal
  const [resettingUser, setResettingUser] = useState<UserItem | null>(null);
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetSaving, setResetSaving] = useState(false);

  // Delete User Modal
  const [deletingUser, setDeletingUser] = useState<UserItem | null>(null);
  const [deleteProcessing, setDeleteProcessing] = useState(false);

  // Copy helper
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  useEffect(() => {
    setSelectedMode(authMode);
  }, [authMode]);

  // Fetch Users
  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await api.get("/admin/users");
      if (res.data.success) {
        setUsersList(res.data.users || []);
      }
    } catch (err) {
      console.error("Failed to load users:", err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (selectedMode === "user_based") {
      fetchUsers();
    }
  }, [selectedMode]);

  // Handle Mode Change
  const handleModeChange = async (newMode: "universal" | "user_based") => {
    setSelectedMode(newMode);
    setModeError(null);
    setModeSuccess(null);

    try {
      const res = await api.put("/admin/auth-mode", { authMode: newMode });
      if (res.data.success) {
        setModeSuccess(
          `Active authentication mode switched to ${
            newMode === "universal" ? "Universal Password" : "User-Based System"
          }`
        );
        await refreshAuthMode();
        if (newMode === "user_based") {
          fetchUsers();
        }
      }
    } catch (err: any) {
      setModeError(err.response?.data?.message || "Failed to update auth mode");
    }
  };

  // Update Universal Password
  const handleUniversalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUniversalPass.trim()) return;

    setUniversalSubmitting(true);
    setUniversalError(null);
    setUniversalSuccess(null);

    try {
      const res = await api.put("/admin/auth-mode", {
        universalPassword: newUniversalPass.trim(),
      });
      if (res.data.success) {
        setUniversalSuccess("Universal archive password updated successfully!");
        setNewUniversalPass("");
      }
    } catch (err: any) {
      setUniversalError(err.response?.data?.message || "Failed to update password");
    } finally {
      setUniversalSubmitting(false);
    }
  };

  // Validate YYYXXX format
  const isIdValid = /^[A-Z]{3}[0-9]{3}$/.test(newUserId.trim().toUpperCase());

  // Add Single User
  const handleAddUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserError(null);
    setUserSuccess(null);

    if (!isIdValid) {
      setUserError("User ID must strictly be 3 letters + 3 digits (e.g. NUR001)");
      return;
    }

    if (!newUserPass.trim()) {
      setUserError("Password is required");
      return;
    }

    setUserSubmitting(true);
    try {
      const res = await api.post("/admin/users", {
        customId: newUserId.trim().toUpperCase(),
        password: newUserPass.trim(),
        name: newUserName.trim(),
      });

      if (res.data.success) {
        setUserSuccess(`User ${res.data.user.customId} created successfully!`);
        setNewUserId("");
        setNewUserPass("");
        setNewUserName("");
        fetchUsers();
      }
    } catch (err: any) {
      setUserError(err.response?.data?.message || "Failed to create user");
    } finally {
      setUserSubmitting(false);
    }
  };

  // Auto-Generate Batch Users
  const handleAutoGenerate = async () => {
    setBatchSubmitting(true);
    setGeneratedBatch(null);

    try {
      const res = await api.post("/admin/users/auto-generate", {
        prefix: batchPrefix.trim().toUpperCase(),
        count: batchCount,
        defaultPassword: batchPassword,
      });

      if (res.data.success) {
        setGeneratedBatch(res.data.users);
        fetchUsers();
      }
    } catch (err: any) {
      console.error("Batch generate failed:", err);
    } finally {
      setBatchSubmitting(false);
    }
  };

  // Toggle User Active Status
  const handleToggleUserStatus = async (user: UserItem) => {
    try {
      const res = await api.put(`/admin/users/${user._id}`, {
        isActive: !user.isActive,
      });
      if (res.data.success) {
        setUsersList((prev) =>
          prev.map((u) => (u._id === user._id ? { ...u, isActive: !u.isActive } : u))
        );
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  // Reset User Password
  const handleSaveResetPassword = async () => {
    if (!resettingUser || !resetNewPass.trim()) return;
    setResetSaving(true);

    try {
      const res = await api.put(`/admin/users/${resettingUser._id}`, {
        password: resetNewPass.trim(),
      });
      if (res.data.success) {
        setResettingUser(null);
        setResetNewPass("");
      }
    } catch (err) {
      console.error("Reset password failed:", err);
    } finally {
      setResetSaving(false);
    }
  };

  // Confirm Delete User
  const handleConfirmDeleteUser = async () => {
    if (!deletingUser) return;
    setDeleteProcessing(true);

    try {
      const res = await api.delete(`/admin/users/${deletingUser._id}`);
      if (res.data.success) {
        setDeletingUser(null);
        fetchUsers();
      }
    } catch (err) {
      console.error("Delete user failed:", err);
    } finally {
      setDeleteProcessing(false);
    }
  };

  // Filtered Users
  const filteredUsers = usersList.filter((u) => {
    if (!userSearchQuery.trim()) return true;
    const q = userSearchQuery.toLowerCase().trim();
    return (
      u.customId.toLowerCase().includes(q) ||
      (u.name && u.name.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header Info */}
      <div className="border-b border-slate-200/80 pb-3 dark:border-slate-800/80">
        <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
          Access Control &amp; Student Authentication
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500">
          Configure how students unlock the archive. Only one authentication method
          is active at any time.
        </p>
      </div>

      {modeSuccess && (
        <Alert
          color="success"
          icon={CheckCircle}
          onDismiss={() => setModeSuccess(null)}
          className="rounded-xl text-xs"
        >
          {modeSuccess}
        </Alert>
      )}

      {modeError && (
        <Alert
          color="failure"
          icon={AlertCircle}
          onDismiss={() => setModeError(null)}
          className="rounded-xl text-xs"
        >
          {modeError}
        </Alert>
      )}

      {/* Mode Selection Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {/* Option 1: Universal Password */}
        <div
          onClick={() => handleModeChange("universal")}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 active:scale-[0.99] ${
            selectedMode === "universal"
              ? "border-teal-500 bg-teal-50/50 shadow-md shadow-teal-500/10 ring-2 ring-teal-500/20 dark:bg-teal-950/20"
              : "border-slate-200/80 bg-white/90 hover:border-slate-300 dark:border-slate-800/80 dark:bg-slate-900/90"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  selectedMode === "universal"
                    ? "bg-gradient-to-tr from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                  Universal Password
                </h4>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  Single shared passkey for all students
                </p>
              </div>
            </div>
            <input
              type="radio"
              name="authModeRadio"
              checked={selectedMode === "universal"}
              onChange={() => handleModeChange("universal")}
              className="h-4 w-4 text-teal-600 focus:ring-teal-500"
            />
          </div>

          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
            Students see a single password field to unlock the entire archive.
          </p>

          {selectedMode === "universal" && (
            <div className="mt-2.5">
              <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                Active Mode
              </span>
            </div>
          )}
        </div>

        {/* Option 2: User-Based System */}
        <div
          onClick={() => handleModeChange("user_based")}
          className={`cursor-pointer rounded-2xl border p-4 transition-all duration-200 active:scale-[0.99] ${
            selectedMode === "user_based"
              ? "border-teal-500 bg-teal-50/50 shadow-md shadow-teal-500/10 ring-2 ring-teal-500/20 dark:bg-teal-950/20"
              : "border-slate-200/80 bg-white/90 hover:border-slate-300 dark:border-slate-800/80 dark:bg-slate-900/90"
          }`}
        >
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  selectedMode === "user_based"
                    ? "bg-gradient-to-tr from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/20"
                    : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                <Users className="h-5 w-5" />
              </div>
              <div>
                <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                  User-Based System
                </h4>
                <p className="text-[11px] text-slate-400 dark:text-slate-500">
                  Individual accounts with YYYXXX IDs
                </p>
              </div>
            </div>
            <input
              type="radio"
              name="authModeRadio"
              checked={selectedMode === "user_based"}
              onChange={() => handleModeChange("user_based")}
              className="h-4 w-4 text-teal-600 focus:ring-teal-500"
            />
          </div>

          <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
            Requires students to log in using a 6-character ID (e.g. NUR001) and password.
          </p>

          {selectedMode === "user_based" && (
            <div className="mt-2.5">
              <span className="inline-flex rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                Active Mode
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION A: UNIVERSAL PASSWORD CONFIGURATION                               */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
        <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800/80">
          <KeyRound className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white sm:text-base">
            Universal Password Settings
          </h4>
        </div>

        {universalSuccess && (
          <Alert color="success" className="mt-3 rounded-xl text-xs">
            {universalSuccess}
          </Alert>
        )}
        {universalError && (
          <Alert color="failure" className="mt-3 rounded-xl text-xs">
            {universalError}
          </Alert>
        )}

        <form onSubmit={handleUniversalSubmit} className="mt-3.5 max-w-md space-y-3.5">
          <div>
            <label htmlFor="universalPass" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              New Universal Archive Password
            </label>
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <Lock className="h-4 w-4 text-slate-400" />
              </div>
              <input
                id="universalPass"
                type="text"
                placeholder="e.g. change-me-student"
                value={newUniversalPass}
                onChange={(e) => setNewUniversalPass(e.target.value)}
                required
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={universalSubmitting || !newUniversalPass.trim()}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-5 text-sm font-bold text-white shadow-md shadow-teal-500/20 transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
          >
            {universalSubmitting ? "Updating..." : "Update Universal Password"}
          </button>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* SECTION B: USER-BASED SYSTEM MANAGEMENT                                   */}
      {/* ========================================================================= */}
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:gap-4 lg:grid-cols-12">
          {/* Add Single User Form */}
          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800/80">
                <UserPlus className="h-4 w-4 text-teal-600" />
                <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                  Add Single Student Account
                </h4>
              </div>

              {userSuccess && (
                <Alert color="success" className="mt-3 rounded-xl text-xs">
                  {userSuccess}
                </Alert>
              )}
              {userError && (
                <Alert color="failure" className="mt-3 rounded-xl text-xs">
                  {userError}
                </Alert>
              )}

              <form onSubmit={handleAddUserSubmit} className="mt-3 space-y-3">
                <div>
                  <label htmlFor="customId" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    User ID (Strictly YYYXXX Format)
                  </label>
                  <input
                    id="customId"
                    type="text"
                    placeholder="e.g. NUR001, MED102"
                    value={newUserId}
                    onChange={(e) =>
                      setNewUserId(e.target.value.toUpperCase().slice(0, 6))
                    }
                    required
                    className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                  />
                  {newUserId && (
                    <span
                      className={`mt-1 block text-xs font-semibold ${
                        isIdValid ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {isIdValid
                        ? "✓ Valid YYYXXX format"
                        : "✗ Must match 3 letters + 3 numbers (e.g. NUR001)"}
                    </span>
                  )}
                </div>

                <div>
                  <label htmlFor="newUserPass" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Student Password
                  </label>
                  <input
                    id="newUserPass"
                    type="text"
                    placeholder="Set password or generate..."
                    value={newUserPass}
                    onChange={(e) => setNewUserPass(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                  />
                  <div className="mt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setNewUserPass(
                          "pass" + Math.floor(1000 + Math.random() * 9000)
                        )
                      }
                      className="text-xs font-semibold text-teal-600 hover:underline dark:text-teal-400"
                    >
                      Generate Random Password
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="newUserName" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Student Name (Optional)
                  </label>
                  <input
                    id="newUserName"
                    type="text"
                    placeholder="e.g. Jane Doe"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={userSubmitting || !isIdValid || !newUserPass.trim()}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-sm font-bold text-white shadow-md shadow-teal-500/20 transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
                >
                  {userSubmitting ? "Creating..." : "Add Student Account"}
                </button>
              </form>
            </div>
          </div>

          {/* Auto-Generate Batch Accounts */}
          <div className="lg:col-span-6">
            <div className="h-full rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
              <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800/80">
                <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white">
                  Batch Auto-Generate Accounts
                </h4>
              </div>

              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                Quickly create sequential accounts (e.g. NUR001, NUR002...) for an
                entire class or semester batch.
              </p>

              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="batchPrefix" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      3-Letter Prefix
                    </label>
                    <input
                      id="batchPrefix"
                      value={batchPrefix}
                      onChange={(e) =>
                        setBatchPrefix(
                          e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3)
                        )
                      }
                      maxLength={3}
                      placeholder="NUR"
                      className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                    />
                  </div>

                  <div>
                    <label htmlFor="batchCount" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Count
                    </label>
                    <input
                      id="batchCount"
                      type="number"
                      min={1}
                      max={50}
                      value={batchCount}
                      onChange={(e) => setBatchCount(Number(e.target.value))}
                      className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="batchPassword" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Default Initial Password
                  </label>
                  <input
                    id="batchPassword"
                    value={batchPassword}
                    onChange={(e) => setBatchPassword(e.target.value)}
                    className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleAutoGenerate}
                  disabled={batchSubmitting || batchPrefix.length !== 3}
                  className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-purple-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20 transition-all hover:from-indigo-600 hover:to-purple-700 active:scale-95 disabled:opacity-50"
                >
                  {batchSubmitting ? (
                    <Spinner size="sm" />
                  ) : (
                    `Generate ${batchCount} Accounts (${batchPrefix}...)`
                  )}
                </button>
              </div>

              {/* Generated Batch Summary Display */}
              {generatedBatch && (
                <div className="mt-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-3 text-xs dark:border-teal-900/60 dark:bg-teal-950/40">
                  <p className="font-heading font-bold text-teal-800 dark:text-teal-300">
                    ✓ Generated {generatedBatch.length} Accounts:
                  </p>
                  <div className="mt-2 max-h-28 overflow-y-auto space-y-1">
                    {generatedBatch.map((u, i) => (
                      <div
                        key={u.customId}
                        className="flex items-center justify-between font-mono text-[11px]"
                      >
                        <span>
                          ID: <strong>{u.customId}</strong> | Pass:{" "}
                          <strong>{u.initialPassword}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              `ID: ${u.customId}\nPassword: ${u.initialPassword}`
                            );
                            setCopiedIndex(i);
                            setTimeout(() => setCopiedIndex(null), 2000);
                          }}
                          className="text-teal-700 hover:text-teal-900 dark:text-teal-300"
                        >
                          {copiedIndex === i ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Registered Users Table */}
        <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800/80 sm:flex-row sm:items-center">
            <div>
              <h4 className="font-heading text-sm font-bold text-slate-900 dark:text-white sm:text-base">
                Registered Student Accounts ({usersList.length})
              </h4>
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Manage user credentials, active statuses, and password resets.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative w-48">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                  <Search className="h-3.5 w-3.5 text-slate-400" />
                </div>
                <input
                  type="text"
                  placeholder="Search ID or name..."
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-8 pr-2.5 text-xs font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white"
                />
              </div>
              <button
                type="button"
                onClick={fetchUsers}
                title="Refresh"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/80 bg-white text-slate-600 transition-all hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {loadingUsers ? (
            <div className="flex min-h-[140px] flex-col items-center justify-center gap-2">
              <Spinner size="md" color="info" />
              <p className="text-xs text-slate-500">Loading accounts...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No registered user accounts found.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-slate-400">
                  <tr>
                    <th className="px-3.5 py-2.5">User ID</th>
                    <th className="px-3.5 py-2.5">Name</th>
                    <th className="px-3.5 py-2.5">Status</th>
                    <th className="px-3.5 py-2.5">Created</th>
                    <th className="px-3.5 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredUsers.map((user) => (
                    <tr
                      key={user._id}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-3.5 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                        {user.customId}
                      </td>
                      <td className="px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                        {user.name || "—"}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(user)}
                          title="Click to toggle status"
                          className="active:scale-95 transition-transform"
                        >
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              user.isActive
                                ? "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                                : "bg-rose-500/10 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                            }`}
                          >
                            {user.isActive ? "Active" : "Disabled"}
                          </span>
                        </button>
                      </td>
                      <td className="px-3.5 py-2.5 text-[11px] text-slate-400 dark:text-slate-500">
                        {formatUploadDate(user.createdAt)}
                      </td>
                      <td className="px-3.5 py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setResettingUser(user);
                              setResetNewPass("");
                            }}
                            title="Reset Password"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-xs font-semibold text-slate-700 transition-all hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300"
                          >
                            <KeyRound className="h-3 w-3 text-amber-500" />
                            <span className="hidden sm:inline">Reset</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingUser(user)}
                            title="Delete Account"
                            className="inline-flex items-center justify-center rounded-lg border border-red-200/80 bg-red-50/60 p-1 text-red-600 transition-all hover:bg-red-100 active:scale-95 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Custom Reset Password Modal */}
      {resettingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800/80">
              <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                Reset Password for {resettingUser.customId}
              </h3>
              <button
                type="button"
                onClick={() => setResettingUser(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Enter a new password for student ID{" "}
                <strong className="text-slate-800 dark:text-slate-200">
                  {resettingUser.customId}
                </strong>
                .
              </p>
              <div>
                <label
                  htmlFor="resetPass"
                  className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  New Password
                </label>
                <input
                  id="resetPass"
                  type="text"
                  value={resetNewPass}
                  onChange={(e) => setResetNewPass(e.target.value)}
                  placeholder="Enter new password..."
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setResettingUser(null)}
                className="rounded-xl border border-slate-300/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveResetPassword}
                disabled={resetSaving || !resetNewPass.trim()}
                className="rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
              >
                {resetSaving ? "Saving..." : "Save Password"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Delete User Modal */}
      {deletingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800/80 dark:bg-slate-900">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 animate-float-gentle">
                <ShieldAlert className="h-7 w-7" />
              </div>

              <h4 className="font-heading mt-3.5 text-base font-extrabold text-slate-900 dark:text-white">
                Delete Account {deletingUser.customId}?
              </h4>

              <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                This student account will be permanently deleted and will no longer be able to log in.
              </p>

              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingUser(null)}
                  className="rounded-xl border border-slate-300/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDeleteUser}
                  disabled={deleteProcessing}
                  className="rounded-xl bg-gradient-to-r from-red-500 to-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:from-red-600 hover:to-rose-700 active:scale-95 disabled:opacity-50"
                >
                  {deleteProcessing ? "Deleting..." : "Delete Account"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccessControlSection;
