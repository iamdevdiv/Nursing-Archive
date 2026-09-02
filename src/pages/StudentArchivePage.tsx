import React, { useState, useEffect, useMemo } from "react";
import {
  DarkThemeToggle,
  Spinner,
  Alert,
} from "flowbite-react";
import {
  FileText,
  Download,
  Search,
  BookOpen,
  Calendar,
  Layers,
  Lock,
  Unlock,
  KeyRound,
  User,
  GraduationCap,
  ShieldCheck,
  LogOut,
  FolderOpen,
  X,
  Sparkles,
  ExternalLink,
  Heart,
  Eye,
  EyeOff,
  Smartphone,
} from "lucide-react";
import confetti from "canvas-confetti";

import { useAuth } from "../context/AuthContext";
import { usePwaInstall } from "../hooks/usePwaInstall";
import { MaintenanceScreen } from "../components/MaintenanceScreen";
import api, {
  PdfItem,
  getPdfViewUrl,
  openPdfViewer,
  getPdfDownloadUrl,
  isPdfDocument,
  isDocxDocument,
} from "../services/api";
import { formatUploadDate, formatFileSize } from "../utils/dateFormatter";

const STORAGE_KEY_SEMESTER = "nursing_archive_selected_semester";
const STORAGE_KEY_SUBJECT = "nursing_archive_selected_subject";

export const StudentArchivePage: React.FC = () => {
  const {
    authMode,
    isStudentAuthenticated,
    studentUser,
    studentLogin,
    studentLogout,
    maintenanceMode,
    maintenanceMessage,
    refreshAuthMode,
    loading: authLoading,
  } = useAuth();

  const { isInstallable, isStandalone, installApp } = usePwaInstall();

  // Authentication gate states
  const [authPassword, setAuthPassword] = useState("");
  const [authUserId, setAuthUserId] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Available semesters (only semesters with at least 1 PDF)
  const [availableSemesters, setAvailableSemesters] = useState<number[]>([]);
  const [loadingSemesters, setLoadingSemesters] = useState<boolean>(true);

  // Archive filters (initially read from localStorage if present)
  const [selectedSemester, setSelectedSemester] = useState<number | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SEMESTER);
      return saved ? Number(saved) : null;
    } catch {
      return null;
    }
  });
  const [selectedSubject, setSelectedSubject] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SUBJECT) || "";
    } catch {
      return "";
    }
  });
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Data states
  const [subjectsList, setSubjectsList] = useState<string[]>([]);
  const [pdfsList, setPdfsList] = useState<PdfItem[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Helper to change semester & persist
  const handleSemesterSelect = (sem: number) => {
    if (selectedSemester === sem) return;
    setSelectedSemester(sem);
    try {
      localStorage.setItem(STORAGE_KEY_SEMESTER, String(sem));
    } catch (e) {
      console.error("Failed to save semester preference:", e);
    }
  };

  // Helper to change subject & persist
  const handleSubjectSelect = async (subj: string) => {
    setSelectedSubject(subj);
    try {
      if (subj) {
        localStorage.setItem(STORAGE_KEY_SUBJECT, subj);
      }
    } catch (e) {
      console.error("Failed to save subject preference:", e);
    }

    if (!selectedSemester) return;

    setLoadingData(true);
    try {
      let url = `/pdfs?semester=${selectedSemester}`;
      if (subj) {
        url += `&subject=${encodeURIComponent(subj)}`;
      }
      const res = await api.get(url);
      if (res.data.success) {
        setPdfsList(res.data.pdfs || []);
      }
    } catch (err) {
      console.error("Failed to fetch PDFs for subject:", err);
    } finally {
      setLoadingData(false);
    }
  };

  // 1. Fetch available semesters on load or when authenticated
  useEffect(() => {
    if (!isStudentAuthenticated) return;

    let isMounted = true;

    const fetchAvailableSemesters = async () => {
      setLoadingSemesters(true);
      try {
        const res = await api.get("/pdfs/available-semesters");
        if (res.data.success && isMounted) {
          const sems: number[] = res.data.semesters || [];
          setAvailableSemesters(sems);

          if (sems.length > 0) {
            const savedSemStr = localStorage.getItem(STORAGE_KEY_SEMESTER);
            const savedSem = savedSemStr ? Number(savedSemStr) : null;
            if (savedSem && sems.includes(savedSem)) {
              setSelectedSemester(savedSem);
            } else {
              setSelectedSemester(sems[0]);
              try {
                localStorage.setItem(STORAGE_KEY_SEMESTER, String(sems[0]));
              } catch (e) {
                console.error(e);
              }
            }
          } else {
            setSelectedSemester(null);
          }
        }
      } catch (err) {
        // Fallback: fetch all pdfs directly
        try {
          const fallbackRes = await api.get("/pdfs");
          if (fallbackRes.data.success && fallbackRes.data.pdfs && isMounted) {
            const sems = Array.from(
              new Set(fallbackRes.data.pdfs.map((p: PdfItem) => p.semester))
            ).sort((a: any, b: any) => a - b) as number[];
            setAvailableSemesters(sems);
            if (sems.length > 0) {
              const savedSemStr = localStorage.getItem(STORAGE_KEY_SEMESTER);
              const savedSem = savedSemStr ? Number(savedSemStr) : null;
              if (savedSem && sems.includes(savedSem)) {
                setSelectedSemester(savedSem);
              } else {
                setSelectedSemester(sems[0]);
              }
            } else {
              setSelectedSemester(null);
            }
          }
        } catch (fallbackErr) {
          console.error("Failed to load semesters:", fallbackErr);
        }
      } finally {
        if (isMounted) {
          setLoadingSemesters(false);
        }
      }
    };

    fetchAvailableSemesters();

    return () => {
      isMounted = false;
    };
  }, [isStudentAuthenticated]);

  // 2. Coordinated data fetching whenever selectedSemester changes
  // This avoids cascading duplicate requests (subjects request + stale PDF request + updated PDF request)
  useEffect(() => {
    if (!isStudentAuthenticated || !selectedSemester) {
      setSubjectsList([]);
      setSelectedSubject("");
      setPdfsList([]);
      return;
    }

    let isMounted = true;
    const controller = new AbortController();

    const loadSemesterData = async () => {
      setLoadingData(true);
      try {
        // Fetch subjects for this semester
        const subjectsRes = await api.get(`/pdfs/subjects?semester=${selectedSemester}`, {
          signal: controller.signal,
        });

        if (!isMounted) return;

        const subjects: string[] = subjectsRes.data.success ? subjectsRes.data.subjects || [] : [];
        setSubjectsList(subjects);

        // Determine target subject (restore from localStorage or use first subject)
        let targetSubj = "";
        if (subjects.length > 0) {
          const savedSubject = localStorage.getItem(STORAGE_KEY_SUBJECT);
          if (savedSubject && subjects.includes(savedSubject)) {
            targetSubj = savedSubject;
          } else {
            targetSubj = subjects[0];
          }
        }

        setSelectedSubject(targetSubj);

        // Fetch PDFs directly for this semester & target subject
        let url = `/pdfs?semester=${selectedSemester}`;
        if (targetSubj) {
          url += `&subject=${encodeURIComponent(targetSubj)}`;
        }
        const pdfsRes = await api.get(url, { signal: controller.signal });

        if (isMounted && pdfsRes.data.success) {
          setPdfsList(pdfsRes.data.pdfs || []);
        }
      } catch (err: any) {
        if (err.name !== "CanceledError" && err.name !== "AbortError") {
          console.error("Failed to load semester data:", err);
        }
      } finally {
        if (isMounted) {
          setLoadingData(false);
        }
      }
    };

    loadSemesterData();

    return () => {
      isMounted = false;
      controller.abort();
    };
  }, [selectedSemester, isStudentAuthenticated]);

  // Filtered PDFs based on search query
  const filteredPdfs = useMemo(() => {
    if (!searchQuery.trim()) return pdfsList;
    const q = searchQuery.toLowerCase().trim();
    return pdfsList.filter(
      (pdf) =>
        pdf.displayName.toLowerCase().includes(q) ||
        pdf.subject.toLowerCase().includes(q)
    );
  }, [pdfsList, searchQuery]);

  // Handle Authentication Submit
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);

    try {
      const res = await studentLogin({
        password: authPassword,
        userId: authMode === "user_based" ? authUserId : undefined,
      });

      if (res.success) {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.6 },
          colors: ["#14b8a6", "#10b981", "#06b6d4", "#6366f1"],
        });
        setAuthPassword("");
        setAuthUserId("");
      } else {
        setAuthError(res.message || "Authentication failed");
      }
    } catch (err: any) {
      setAuthError(err.message || "An unexpected error occurred");
    } finally {
      setAuthSubmitting(false);
    }
  };

  if (!authLoading && maintenanceMode) {
    return (
      <MaintenanceScreen
        message={maintenanceMessage}
        onRefresh={refreshAuthMode}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fafc] text-slate-900 transition-colors duration-300 dark:bg-[#090d16] dark:text-slate-100">
      {/* Decorative Ambient Glowing Orbs */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden opacity-50 dark:opacity-40">
        <div className="absolute -top-32 -left-20 h-96 w-96 rounded-full bg-gradient-to-tr from-teal-400/20 to-emerald-400/20 blur-[90px] animate-pulse-glow" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-gradient-to-br from-cyan-400/15 to-blue-500/15 blur-[100px] animate-pulse-glow" style={{ animationDelay: "1.5s" }} />
        <div className="absolute -bottom-32 left-1/4 h-96 w-96 rounded-full bg-gradient-to-tr from-teal-500/15 to-indigo-500/15 blur-[110px]" />
      </div>

      {/* Floating Glass Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 px-3.5 py-2.5 backdrop-blur-xl dark:border-slate-800/80 dark:bg-[#090d16]/80 sm:px-8 sm:py-3">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="group relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-teal-500 via-teal-600 to-emerald-500 text-white shadow-md shadow-teal-500/25 transition-transform duration-200 active:scale-95 sm:h-10 sm:w-10">
              <GraduationCap className="h-5 w-5 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
            </div>
            <div>
              <h1 className="font-heading text-base font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-lg">
                Nursing Archive
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {isStudentAuthenticated && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300 sm:inline-flex">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{studentUser?.userId ? `ID: ${studentUser.userId}` : "Unlocked"}</span>
                </span>
                <button
                  type="button"
                  onClick={studentLogout}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition-all duration-150 hover:border-slate-300 hover:bg-slate-100 hover:text-red-600 active:scale-95 dark:border-slate-800 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-red-400"
                  title="Lock Archive"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Lock</span>
                </button>
              </div>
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

      {/* Main Content Container */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-start px-3.5 py-4 sm:px-8 sm:py-7">
        {authLoading ? (
          <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
            <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 shadow-inner dark:bg-teal-950/40 dark:text-teal-400">
              <Spinner size="lg" color="info" />
            </div>
            <p className="font-heading text-xs font-semibold text-slate-500 dark:text-slate-400">
              Loading Nursing Archive...
            </p>
          </div>
        ) : !isStudentAuthenticated ? (
          /* ========================================================================= */
          /* AUTHENTICATION GATE (CUTE FLOATING KEYCARD)                               */
          /* ========================================================================= */
          <div className="my-auto flex w-full items-center justify-center py-6">
            <div className="relative w-full max-w-md">
              {/* Cute glowing backdrop */}
              <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-teal-500/30 via-emerald-500/30 to-cyan-500/30 opacity-70 blur-xl transition-all" />

              <div className="relative rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-2xl backdrop-blur-2xl dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-8">
                <div className="text-center">
                  <div className="relative mx-auto mb-3.5 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-50 to-emerald-100 text-teal-600 shadow-md shadow-teal-500/10 ring-8 ring-teal-50/50 dark:from-teal-950/60 dark:to-emerald-950/40 dark:text-teal-300 dark:ring-teal-950/30 animate-float-gentle">
                    <KeyRound className="h-8 w-8" />
                    <Sparkles className="absolute -top-1 -right-1 h-4 w-4 text-amber-400 animate-pulse" />
                  </div>
                  <h2 className="font-heading text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
                    {authMode === "universal"
                      ? "Archive Access Key"
                      : "Student Login"}
                  </h2>
                  {authMode === "user_based" && (
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Enter your registered Student ID (e.g. NUR001) and password.
                    </p>
                  )}
                </div>

                {authError && (
                  <Alert color="failure" className="mt-4 rounded-xl text-xs">
                    {authError}
                  </Alert>
                )}

                <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
                  {authMode === "user_based" && (
                    <div>
                      <label htmlFor="userId" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Student User ID
                      </label>
                      <div className="relative">
                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                          <User className="h-4 w-4 text-slate-400" />
                        </div>
                        <input
                          id="userId"
                          type="text"
                          placeholder="e.g. NUR001"
                          value={authUserId}
                          onChange={(e) => setAuthUserId(e.target.value.toUpperCase())}
                          maxLength={6}
                          required
                          autoFocus
                          className="h-11 w-full rounded-xl border border-slate-300/90 bg-slate-50/80 pl-10 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900 dark:focus:ring-teal-500/20"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      {authMode === "universal"
                        ? "Archive Password"
                        : "Account Password"}
                    </label>
                    <div className="relative">
                      <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                        <Lock className="h-4 w-4 text-slate-400" />
                      </div>
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        placeholder="Enter access password..."
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        required
                        autoFocus={authMode === "universal"}
                        className="h-11 w-full rounded-xl border border-slate-300/90 bg-slate-50/80 pl-10 pr-10 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900 dark:focus:ring-teal-500/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200"
                        tabIndex={-1}
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="group relative flex h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-teal-500 via-teal-600 to-emerald-600 font-heading font-bold text-white shadow-lg shadow-teal-500/30 transition-all duration-200 hover:from-teal-600 hover:via-teal-700 hover:to-emerald-700 active:scale-[0.98] disabled:opacity-50"
                  >
                    {authSubmitting ? (
                      <div className="flex items-center gap-2">
                        <Spinner size="sm" />
                        <span>Verifying...</span>
                      </div>
                    ) : (
                      <div className="flex items-center justify-center gap-2">
                        <Unlock className="h-4 w-4 transition-transform duration-200 group-hover:rotate-12" />
                        <span>
                          {authMode === "universal"
                            ? "Unlock Archive"
                            : "Log In to Archive"}
                        </span>
                      </div>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* AUTHENTICATED STUDENT ARCHIVE VIEW                                        */
          /* ========================================================================= */
          <div className="space-y-4 sm:space-y-5">
            {/* Loading semesters check */}
            {loadingSemesters ? (
              <div className="flex min-h-[200px] flex-col items-center justify-center gap-2.5">
                <Spinner size="md" color="info" />
                <p className="text-xs text-slate-500">Checking available curriculum semesters...</p>
              </div>
            ) : availableSemesters.length === 0 ? (
              <div className="mx-auto my-10 max-w-md rounded-3xl border border-dashed border-slate-300 bg-white/80 p-8 text-center backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/80">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-teal-50 text-teal-600 dark:bg-teal-950/40 dark:text-teal-400 animate-float-gentle">
                  <FolderOpen className="h-8 w-8" />
                </div>
                <h3 className="font-heading mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  No Curriculum Documents Uploaded Yet
                </h3>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  There are currently no uploaded PDF notes in the archive. Documents will appear here once published by the department.
                </p>
              </div>
            ) : (
              <>
                {/* Control Center: Mobile-First Swipeable Semester Pills + Subject & Search */}
                <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5 shadow-sm backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-4">
                  <div className="space-y-3">
                    {/* 1. Mobile-Optimized Semester Switcher (Swipeable Carousel) */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                          <Layers className="h-3.5 w-3.5 text-teal-500" />
                          <span className="font-heading uppercase tracking-wider text-[11px]">Select Semester</span>
                        </div>
                      </div>

                      {/* Smooth Horizontal Scrollable Pills */}
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 -mx-1 px-1">
                        {availableSemesters.map((sem) => {
                          const isSelected = selectedSemester === sem;
                          return (
                            <button
                              key={sem}
                              type="button"
                              onClick={() => handleSemesterSelect(sem)}
                              className={`group relative flex flex-shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 active:scale-95 ${
                                isSelected
                                  ? "bg-gradient-to-r from-teal-500 to-emerald-500 text-white shadow-md shadow-teal-500/25 ring-2 ring-teal-500/30 scale-[1.02]"
                                  : "border border-slate-200/80 bg-slate-50/80 text-slate-700 hover:border-teal-400/50 hover:bg-teal-50/50 hover:text-teal-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-teal-500/50 dark:hover:bg-slate-800 dark:hover:text-teal-300"
                              }`}
                            >
                              {isSelected && (
                                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                              )}
                              <span>Sem {sem}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Subject Dropdown & Quick Search Bar */}
                    <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 pt-3 dark:border-slate-800/80 sm:grid-cols-12 sm:gap-3">
                      {/* Subject Selector */}
                      <div className="sm:col-span-7">
                        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5 text-teal-500" />
                            <label htmlFor="subjectSelect" className="font-heading text-[11px] uppercase tracking-wider">
                              Subject
                            </label>
                          </div>
                          {subjectsList.length > 0 && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              {subjectsList.length} {subjectsList.length === 1 ? "Subject" : "Subjects"}
                            </span>
                          )}
                        </div>
                        <select
                          id="subjectSelect"
                          value={selectedSubject}
                          onChange={(e) => handleSubjectSelect(e.target.value)}
                          disabled={subjectsList.length === 0}
                          className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-xs sm:text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 disabled:opacity-60 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                        >
                          {subjectsList.length === 0 ? (
                            <option value="">No subjects in this semester</option>
                          ) : (
                            subjectsList.map((subj) => (
                              <option key={subj} value={subj}>
                                {subj}
                              </option>
                            ))
                          )}
                        </select>
                      </div>

                      {/* Search Bar */}
                      <div className="sm:col-span-5">
                        <div className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                          <div className="flex items-center gap-1.5">
                            <Search className="h-3.5 w-3.5 text-teal-500" />
                            <label htmlFor="searchFilter" className="font-heading text-[11px] uppercase tracking-wider">
                              Search Documents
                            </label>
                          </div>
                          {searchQuery && (
                            <span className="text-[11px] font-bold text-teal-600 dark:text-teal-400">
                              {filteredPdfs.length} {filteredPdfs.length === 1 ? "match" : "matches"}
                            </span>
                          )}
                        </div>
                        <div className="relative">
                          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                            <Search className="h-4 w-4 text-slate-400" />
                          </div>
                          <input
                            id="searchFilter"
                            type="text"
                            placeholder="Filter by title..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-8 text-xs sm:text-sm font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-500 dark:focus:border-teal-500 dark:focus:bg-slate-900"
                          />
                          {searchQuery && (
                            <button
                              type="button"
                              onClick={() => setSearchQuery("")}
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                              title="Clear search"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* PDFs Header & Grid Section */}
                {/* PDFs Header & Grid Section */}
                <div>
                  <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between px-1">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-heading text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                          {selectedSubject ? selectedSubject : `Semester ${selectedSemester}`}
                        </h3>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-teal-500/10 px-2.5 py-0.5 text-xs font-bold text-teal-700 ring-1 ring-teal-500/20 dark:bg-teal-500/15 dark:text-teal-300">
                          {filteredPdfs.length} {filteredPdfs.length === 1 ? "File" : "Files"}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                        Semester {selectedSemester} Curriculum Archive
                      </p>
                    </div>
                  </div>

                  {/* Loading Shimmer Skeletons */}
                  {loadingData ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {[1, 2, 3].map((n) => (
                        <div
                          key={n}
                          className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-white/70 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/70 dark:bg-slate-900/70"
                        >
                          <div className="flex items-center justify-between">
                            <div className="h-5 w-16 rounded-md bg-slate-200 dark:bg-slate-800" />
                            <div className="h-4 w-14 rounded-md bg-slate-200 dark:bg-slate-800" />
                          </div>
                          <div className="mt-3 h-4 w-3/4 rounded-md bg-slate-200 dark:bg-slate-800" />
                          <div className="mt-2 h-5 w-full rounded-md bg-slate-200 dark:bg-slate-800" />
                          <div className="mt-4 flex gap-2 pt-2">
                            <div className="h-9 flex-1 rounded-xl bg-slate-200 dark:bg-slate-800" />
                            <div className="h-9 flex-1 rounded-xl bg-slate-200 dark:bg-slate-800" />
                          </div>
                          {/* Shimmer overlay */}
                          <div className="absolute inset-0 animate-shimmer" />
                        </div>
                      ))}
                    </div>
                  ) : filteredPdfs.length === 0 ? (
                    /* Cute Empty state */
                    <div className="rounded-3xl border border-dashed border-slate-300/80 bg-white/60 p-8 text-center backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/50">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-300 animate-float-gentle">
                        <FileText className="h-7 w-7" />
                      </div>
                      <h4 className="font-heading mt-3.5 text-sm font-bold text-slate-900 dark:text-white">
                        {searchQuery
                          ? "No matching documents found"
                          : "No PDFs Available for this Selection"}
                      </h4>
                      <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
                        {searchQuery
                          ? `No files matched "${searchQuery}". Try searching with a different term.`
                          : `There are currently no uploaded PDF notes for ${
                              selectedSubject || `Semester ${selectedSemester}`
                            }.`}
                      </p>
                    </div>
                  ) : (
                    /* PDF Cards Grid (Mobile-friendly, high-contrast, cute micro-animations) */
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {filteredPdfs.map((pdf) => (
                        <div
                          key={pdf._id}
                          className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-teal-500/40 hover:shadow-lg hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 dark:hover:border-teal-500/40 dark:hover:shadow-teal-500/5"
                        >
                          <div>
                            {/* Card Badges Row */}
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isDocxDocument(pdf) ? (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-blue-500/10 px-2 py-0.5 text-[11px] font-extrabold text-blue-600 ring-1 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-400">
                                    <FileText className="h-3 w-3" />
                                    <span>DOCX</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/10 px-2 py-0.5 text-[11px] font-extrabold text-rose-600 ring-1 ring-rose-500/20 dark:bg-rose-500/15 dark:text-rose-400">
                                    <FileText className="h-3 w-3" />
                                    <span>PDF</span>
                                  </span>
                                )}
                                <span className="inline-flex items-center rounded-lg bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                                  Sem {pdf.semester}
                                </span>
                              </div>

                              <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                                {formatFileSize(pdf.fileSize)}
                              </span>
                            </div>

                            {/* Subject Subtitle */}
                            <div className="font-heading mb-1 text-[11px] font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 line-clamp-1">
                              {pdf.subject}
                            </div>

                            {/* Display Name */}
                            <h4 className="font-heading text-sm font-bold leading-snug text-slate-900 transition-colors group-hover:text-teal-600 dark:text-white dark:group-hover:text-teal-400 break-words">
                              {pdf.displayName}
                            </h4>

                            {/* Upload Date */}
                            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                              <Calendar className="h-3 w-3" />
                              <span>{formatUploadDate(pdf.createdAt)}</span>
                            </div>
                          </div>

                          {/* Action Buttons Row */}
                          {isPdfDocument(pdf) ? (
                            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                              {/* Open in new tab without downloading (PDF only) */}
                              <button
                                type="button"
                                onClick={() => openPdfViewer(pdf._id)}
                                className="group/btn flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/70 text-xs font-bold text-slate-700 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/60 hover:text-teal-700 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:bg-slate-800 dark:hover:text-teal-300"
                              >
                                <ExternalLink className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:-translate-y-0.5 group-hover/btn:translate-x-0.5 text-teal-600 dark:text-teal-400" />
                                <span>View</span>
                              </button>

                              {/* Direct Download Button (PDF) */}
                              <button
                                type="button"
                                onClick={() => {
                                  const cleanTitle = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
                                  const link = document.createElement("a");
                                  link.href = getPdfDownloadUrl(pdf._id, "pdf");
                                  link.download = `${cleanTitle}.pdf`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                }}
                                className="group/btn flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-xs font-bold text-white shadow-sm shadow-teal-500/20 transition-all duration-150 hover:from-teal-600 hover:to-emerald-600 hover:shadow-md hover:shadow-teal-500/30 active:scale-95"
                              >
                                <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-y-0.5" />
                                <span>Download</span>
                              </button>
                            </div>
                          ) : (
                            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800/80">
                              {/* Direct Download Button Only (For DOCX Word Documents) */}
                              <button
                                type="button"
                                onClick={() => {
                                  const cleanTitle = pdf.displayName.replace(/\.(pdf|docx|doc)$/i, "");
                                  const link = document.createElement("a");
                                  link.href = getPdfDownloadUrl(pdf._id, "docx");
                                  link.download = `${cleanTitle}.docx`;
                                  document.body.appendChild(link);
                                  link.click();
                                  document.body.removeChild(link);
                                }}
                                className="group/btn flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 text-xs font-bold text-white shadow-sm shadow-teal-500/20 transition-all duration-150 hover:from-teal-600 hover:to-emerald-600 hover:shadow-md hover:shadow-teal-500/30 active:scale-95"
                              >
                                <Download className="h-3.5 w-3.5 transition-transform duration-200 group-hover/btn:translate-y-0.5" />
                                <span>Download Word (.docx)</span>
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* Clean Left-Aligned Footer */}
      <footer className="relative z-10 border-t border-slate-200/70 bg-white/50 py-3.5 text-xs text-slate-500 backdrop-blur-md dark:border-slate-800/70 dark:bg-[#090d16]/50 dark:text-slate-400">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-3.5 sm:px-8">
          <div className="text-[11px] sm:text-xs">
            &copy; {new Date().getFullYear()} Nursing Archive. All rights reserved.
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 font-medium">
            <span>Made with</span>
            <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500 inline-block animate-pulse" />
          </div>
        </div>
      </footer>
    </div>
  );
};

export default StudentArchivePage;
