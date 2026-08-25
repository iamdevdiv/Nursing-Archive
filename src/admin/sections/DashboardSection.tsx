import React, { useEffect, useState } from "react";
import { Spinner } from "flowbite-react";
import {
  FileText,
  BookOpen,
  HardDrive,
  KeyRound,
  ArrowUpRight,
  ExternalLink,
  Download,
} from "lucide-react";

import api, {
  AdminStats,
  PdfItem,
  getPdfViewUrl,
  getPdfDownloadUrl,
  isPdfDocument,
  isDocxDocument,
} from "../../services/api";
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

  useEffect(() => {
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
          // Take 5 most recent documents
          setRecentPdfs((pdfsRes.data.pdfs || []).slice(0, 5));
        }
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center gap-2">
        <Spinner size="lg" color="info" />
        <p className="font-heading text-xs text-slate-500">Loading system metrics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Metric Cards Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        {/* Total Documents */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Total Notes</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 transition-colors group-hover:bg-teal-500 group-hover:text-white dark:bg-teal-500/20 dark:text-teal-400">
              <FileText className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {stats?.totalPdfs ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">Documents archived</span>
        </div>

        {/* Total Subjects */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Subjects</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-600 transition-colors group-hover:bg-cyan-500 group-hover:text-white dark:bg-cyan-500/20 dark:text-cyan-400">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {stats?.totalSubjects ?? 0}
          </p>
          <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">Active subjects</span>
        </div>

        {/* Storage Used */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Storage</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 transition-colors group-hover:bg-indigo-500 group-hover:text-white dark:bg-indigo-500/20 dark:text-indigo-400">
              <HardDrive className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            {formatFileSize(stats?.storageBytes ?? 0)}
          </p>
          <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">Cloudflare R2 storage</span>
        </div>

        {/* Auth Mode */}
        <div className="group rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-500/5 dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Security Mode</span>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white dark:bg-amber-500/20 dark:text-amber-400">
              <KeyRound className="h-4 w-4" />
            </div>
          </div>
          <p className="mt-2 font-heading text-sm font-extrabold capitalize text-slate-900 dark:text-white sm:text-base">
            {stats?.authMode === "universal" ? "Universal" : "User-Based"}
          </p>
          <span className="mt-1 block text-[11px] text-slate-400 dark:text-slate-500">
            {stats?.authMode === "universal" ? "Single archive password" : `${stats?.activeUsers ?? 0} active users`}
          </span>
        </div>
      </div>

      {/* Quick Action Navigation Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {/* Upload Shortcut Card */}
        <div
          onClick={onNavigateToUpload}
          className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-teal-500/10 via-white to-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-teal-500/10 dark:border-slate-800/80 dark:from-teal-950/30 dark:via-slate-900/90 dark:to-slate-900/90 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500 text-white shadow-md shadow-teal-500/20 transition-transform group-hover:scale-110">
              <FileText className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-600 dark:group-hover:text-teal-400" />
          </div>
          <h3 className="mt-4 font-heading text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
            Upload &amp; Manage Documents
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add PDF or DOCX lecture files, update titles and semesters, or remove obsolete files.
          </p>
        </div>

        {/* Access Control Shortcut Card */}
        <div
          onClick={onNavigateToUpload}
          className="group relative cursor-pointer overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-indigo-500/10 via-white to-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-indigo-500/10 dark:border-slate-800/80 dark:from-indigo-950/30 dark:via-slate-900/90 dark:to-slate-900/90 sm:p-6"
        >
          <div className="flex items-center justify-between">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md shadow-indigo-500/20 transition-transform group-hover:scale-110">
              <KeyRound className="h-5 w-5" />
            </div>
            <ArrowUpRight className="h-5 w-5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
          </div>
          <h3 className="mt-4 font-heading text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
            Manage Access &amp; Passwords
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Switch between Universal Password &amp; Student IDs, batch generate credentials.
          </p>
        </div>
      </div>

      {/* Recent Uploads Table */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800/80">
          <div>
            <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
              Recently Uploaded Notes
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Latest documents in the student archive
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
            No documents uploaded yet. Go to "Documents &amp; Upload" tab to add files.
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-3.5 py-3">Document Title</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Subject</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Semester</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Uploaded</th>
                  <th className="px-3.5 py-3 text-right whitespace-nowrap">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {recentPdfs.map((pdf) => (
                  <tr key={pdf._id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="px-3.5 py-3 font-semibold text-slate-900 dark:text-white max-w-xs sm:max-w-sm">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="break-words">{pdf.displayName}</span>
                        {isDocxDocument(pdf) ? (
                          <span className="inline-flex shrink-0 items-center rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-extrabold text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 whitespace-nowrap">
                            DOCX
                          </span>
                        ) : (
                          <span className="inline-flex shrink-0 items-center rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 whitespace-nowrap">
                            PDF
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 font-medium text-teal-600 dark:text-teal-400 whitespace-nowrap">
                      {pdf.subject}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-lg bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                        Sem {pdf.semester}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      {formatUploadDate(pdf.createdAt)}
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      {isPdfDocument(pdf) ? (
                        <button
                          type="button"
                          onClick={() => window.open(getPdfViewUrl(pdf._id), "_blank")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
                        >
                          <ExternalLink className="h-3 w-3" />
                          <span>View</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            const link = document.createElement("a");
                            link.href = getPdfDownloadUrl(pdf._id);
                            link.download = pdf.displayName;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200/80 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
                        >
                          <Download className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                          <span>Download</span>
                        </button>
                      )}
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
