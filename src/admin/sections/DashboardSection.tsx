import React, { useEffect, useState } from "react";
import { Spinner } from "flowbite-react";
import {
  FileText,
  BookOpen,
  HardDrive,
  KeyRound,
  ArrowUpRight,
  Sparkles,
  ExternalLink,
} from "lucide-react";

import api, { AdminStats, PdfItem, getPdfViewUrl } from "../../services/api";
import { formatFileSize, formatUploadDate } from "../../utils/dateFormatter";

interface DashboardSectionProps {
  onNavigateToUpload: () => void;
  onNavigateToAccess: () => void;
}

export const DashboardSection: React.FC<DashboardSectionProps> = ({
  onNavigateToUpload,
}) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentPdfs, setRecentPdfs] = useState<PdfItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const [statsRes, pdfsRes] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/pdfs"),
      ]);

      if (statsRes.data.success) {
        setStats(statsRes.data.stats);
      }
      if (pdfsRes.data.success) {
        setRecentPdfs(pdfsRes.data.pdfs.slice(0, 5));
      }
    } catch (err) {
      console.error("Dashboard data fetch failed:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center gap-3">
        <Spinner size="lg" color="info" />
        <p className="font-heading text-xs font-semibold text-slate-500">Loading Dashboard Metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total PDFs */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-teal-500/40 hover:shadow-lg hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 dark:hover:border-teal-500/40">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Total PDFs
              </p>
              <h3 className="font-heading mt-1 text-2xl font-black text-slate-900 dark:text-white">
                {stats?.totalPdfs || 0}
              </h3>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 transition-transform duration-200 group-hover:scale-110 dark:bg-teal-500/20 dark:text-teal-400">
              <FileText className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            Uploaded in archive
          </div>
        </div>

        {/* Distinct Subjects */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-blue-500/40 hover:shadow-lg hover:shadow-blue-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 dark:hover:border-blue-500/40">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Subjects
              </p>
              <h3 className="font-heading mt-1 text-2xl font-black text-slate-900 dark:text-white">
                {stats?.totalSubjects || 0}
              </h3>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 transition-transform duration-200 group-hover:scale-110 dark:bg-blue-500/20 dark:text-blue-400">
              <BookOpen className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            Across active semesters
          </div>
        </div>

        {/* Auth System Mode */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 dark:hover:border-indigo-500/40">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Auth Mode
              </p>
              <div className="mt-1">
                <span
                  className={`inline-flex rounded-lg px-2 py-0.5 text-[11px] font-bold ${
                    stats?.authMode === "universal"
                      ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                      : "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                  }`}
                >
                  {stats?.authMode === "universal"
                    ? "Universal Key"
                    : "User-Based"}
                </span>
              </div>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 transition-transform duration-200 group-hover:scale-110 dark:bg-indigo-500/20 dark:text-indigo-400">
              <KeyRound className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            {stats?.authMode === "universal"
              ? "Single shared password"
              : `${stats?.activeUsers || 0} student accounts`}
          </div>
        </div>

        {/* Disk Space Used */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:border-amber-500/40 hover:shadow-lg hover:shadow-amber-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 dark:hover:border-amber-500/40">
          <div className="flex items-start justify-between">
            <div>
              <p className="font-heading text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Storage Used
              </p>
              <h3 className="font-heading mt-1 text-2xl font-black text-slate-900 dark:text-white">
                {formatFileSize(stats?.storageBytes || 0)}
              </h3>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 transition-transform duration-200 group-hover:scale-110 dark:bg-amber-500/20 dark:text-amber-400">
              <HardDrive className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 dark:text-slate-500">
            Total PDF disk space
          </div>
        </div>
      </div>

      {/* Recent Uploads Table Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800/80">
          <div>
            <h3 className="font-heading text-sm font-bold text-slate-900 dark:text-white sm:text-base">
              Recently Uploaded PDFs
            </h3>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              Latest curriculum documents added to the archive
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateToUpload}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/80 px-2.5 py-1.5 text-xs font-bold text-slate-700 transition-all duration-150 hover:border-teal-500/40 hover:bg-teal-50/50 hover:text-teal-700 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:border-teal-500/40 dark:hover:bg-slate-800 dark:hover:text-teal-300"
          >
            <span>Manage All</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {recentPdfs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No PDFs uploaded yet. Go to "PDFs &amp; Upload" tab to add documents.
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Document Title</th>
                  <th className="px-3 py-2.5">Subject</th>
                  <th className="px-3 py-2.5">Semester</th>
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-3 py-2.5">Uploaded</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentPdfs.map((pdf) => (
                  <tr key={pdf._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-3 py-3 font-semibold text-slate-900 dark:text-white">
                      {pdf.displayName}
                    </td>
                    <td className="px-3 py-3 font-medium text-teal-600 dark:text-teal-400">
                      {pdf.subject}
                    </td>
                    <td className="px-3 py-3">
                      <span className="inline-flex items-center rounded-lg bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                        Sem {pdf.semester}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-[11px] text-slate-400 dark:text-slate-500">
                      {formatFileSize(pdf.fileSize)}
                    </td>
                    <td className="px-3 py-3 text-[11px] text-slate-400 dark:text-slate-500">
                      {formatUploadDate(pdf.createdAt)}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => window.open(getPdfViewUrl(pdf._id), "_blank")}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>View</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardSection;
