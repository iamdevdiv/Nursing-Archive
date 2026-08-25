import React, { useState, useEffect, useRef } from "react";
import {
  Spinner,
  Alert,
} from "flowbite-react";
import {
  Upload,
  FileText,
  Trash2,
  Edit,
  ExternalLink,
  Download,
  Search,
  CheckCircle,
  AlertCircle,
  BookOpen,
  X,
} from "lucide-react";

import api, {
  PdfItem,
  getPdfViewUrl,
  getPdfDownloadUrl,
  isPdfDocument,
  isDocxDocument,
} from "../../services/api";
import axios from "axios";
import { toTitleCase } from "../../utils/titleCase";
import { formatFileSize, formatUploadDate } from "../../utils/dateFormatter";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const PdfManagementSection: React.FC = () => {
  // Upload Form State
  const [uploadSemester, setUploadSemester] = useState<number>(1);
  const [uploadSubject, setUploadSubject] = useState<string>("");
  const [uploadDisplayName, setUploadDisplayName] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // PDF Table & Filters State
  const [filterSemester, setFilterSemester] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [pdfsList, setPdfsList] = useState<PdfItem[]>([]);
  const [loadingPdfs, setLoadingPdfs] = useState<boolean>(false);

  // Edit Modal State
  const [editingPdf, setEditingPdf] = useState<PdfItem | null>(null);
  const [editSemester, setEditSemester] = useState<number>(1);
  const [editSubject, setEditSubject] = useState<string>("");
  const [editDisplayName, setEditDisplayName] = useState<string>("");
  const [editSaving, setEditSaving] = useState<boolean>(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Modal State
  const [deletingPdf, setDeletingPdf] = useState<PdfItem | null>(null);
  const [deleteProcessing, setDeleteProcessing] = useState<boolean>(false);

  // Fetch PDFs
  const fetchPdfs = async () => {
    setLoadingPdfs(true);
    try {
      let url = "/pdfs";
      if (filterSemester !== "all") {
        url += `?semester=${filterSemester}`;
      }
      const res = await api.get(url);
      if (res.data.success) {
        setPdfsList(res.data.pdfs || []);
      }
    } catch (err) {
      console.error("Failed to load PDFs:", err);
    } finally {
      setLoadingPdfs(false);
    }
  };

  useEffect(() => {
    fetchPdfs();
  }, [filterSemester]);

  // Handle File Selection (PDF and DOCX supported)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
      const validExts = [".pdf", ".docx", ".doc"];

      if (
        file.type === "application/pdf" ||
        file.type.includes("word") ||
        validExts.includes(ext)
      ) {
        setSelectedFile(file);
        setUploadError(null);

        // Auto-suggest display name from filename if empty
        if (!uploadDisplayName.trim()) {
          const cleanName = file.name
            .replace(/\.(pdf|docx|doc)$/i, "")
            .replace(/[-_]/g, " ");
          setUploadDisplayName(toTitleCase(cleanName));
        }
      } else {
        setUploadError("Only PDF (.pdf) and Word documents (.docx, .doc) are supported!");
        setSelectedFile(null);
      }
    }
  };

  // Handle Upload Submission (Direct to Cloudflare R2 or local fallback)
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    if (!selectedFile) {
      setUploadError("Please select a PDF file to upload");
      return;
    }

    if (!uploadSubject.trim()) {
      setUploadError("Subject name is required");
      return;
    }

    if (!uploadDisplayName.trim()) {
      setUploadError("Document display name is required");
      return;
    }

    setUploading(true);

    try {
      // Step 1: Request presigned upload URL from backend
      const urlRes = await api.post("/pdfs/upload-url", {
        originalName: selectedFile.name,
        mimeType: selectedFile.type || "application/pdf",
      });

      if (urlRes.data.success && urlRes.data.useDirectUpload) {
        // Step 2a: Direct Browser-to-Cloudflare-R2 Upload (Bypasses Vercel 4.5MB limit entirely)
        await axios.put(urlRes.data.uploadUrl, selectedFile, {
          headers: {
            "Content-Type": selectedFile.type || "application/pdf",
          },
        });

        // Step 3a: Register metadata in MongoDB
        const saveRes = await api.post("/pdfs/save-metadata", {
          semester: uploadSemester,
          subject: toTitleCase(uploadSubject),
          displayName: toTitleCase(uploadDisplayName),
          r2Key: urlRes.data.key,
          fileSize: selectedFile.size,
          originalName: selectedFile.name,
          mimeType: selectedFile.type || "application/pdf",
        });

        if (saveRes.data.success) {
          setUploadSuccess(
            `Successfully uploaded "${saveRes.data.pdf.displayName}" to Semester ${saveRes.data.pdf.semester}`
          );
          setSelectedFile(null);
          setUploadSubject("");
          setUploadDisplayName("");
          if (fileInputRef.current) fileInputRef.current.value = "";
          fetchPdfs();
        }
      } else {
        // Step 2b: Fallback Server-Side Upload (For local development or when R2 is offline)
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("semester", uploadSemester.toString());
        formData.append("subject", toTitleCase(uploadSubject));
        formData.append("displayName", toTitleCase(uploadDisplayName));

        const res = await api.post("/pdfs/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });

        if (res.data.success) {
          setUploadSuccess(
            `Successfully uploaded "${res.data.pdf.displayName}" to Semester ${res.data.pdf.semester}`
          );
          setSelectedFile(null);
          setUploadSubject("");
          setUploadDisplayName("");
          if (fileInputRef.current) fileInputRef.current.value = "";
          fetchPdfs();
        }
      }
    } catch (err: any) {
      console.error("Upload error:", err);
      setUploadError(
        err.response?.data?.message || err.message || "Failed to upload PDF. Please try again."
      );
    } finally {
      setUploading(false);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (pdf: PdfItem) => {
    setEditingPdf(pdf);
    setEditSemester(pdf.semester);
    setEditSubject(pdf.subject);
    setEditDisplayName(pdf.displayName);
    setEditError(null);
  };

  // Save Edit
  const handleSaveEdit = async () => {
    if (!editingPdf) return;
    setEditSaving(true);
    setEditError(null);

    try {
      const res = await api.put(`/pdfs/${editingPdf._id}`, {
        semester: editSemester,
        subject: toTitleCase(editSubject),
        displayName: toTitleCase(editDisplayName),
      });

      if (res.data.success) {
        setEditingPdf(null);
        fetchPdfs();
      }
    } catch (err: any) {
      setEditError(err.response?.data?.message || "Failed to update PDF");
    } finally {
      setEditSaving(false);
    }
  };

  // Delete PDF
  const handleConfirmDelete = async () => {
    if (!deletingPdf) return;
    setDeleteProcessing(true);

    try {
      const res = await api.delete(`/pdfs/${deletingPdf._id}`);
      if (res.data.success) {
        setDeletingPdf(null);
        fetchPdfs();
      }
    } catch (err: any) {
      console.error("Delete failed:", err);
    } finally {
      setDeleteProcessing(false);
    }
  };

  // Filtered PDFs based on search
  const filteredPdfs = pdfsList.filter((pdf) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      pdf.displayName.toLowerCase().includes(q) ||
      pdf.subject.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Upload PDF Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800/80">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
            <Upload className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white sm:text-lg">
              Upload Curriculum Document
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              PDF and Word (.docx) files supported. Titles are automatically formatted into clean Title Case.
            </p>
          </div>
        </div>

        {uploadSuccess && (
          <Alert
            color="success"
            icon={CheckCircle}
            onDismiss={() => setUploadSuccess(null)}
            className="mt-3 rounded-xl text-xs"
          >
            {uploadSuccess}
          </Alert>
        )}

        {uploadError && (
          <Alert
            color="failure"
            icon={AlertCircle}
            onDismiss={() => setUploadError(null)}
            className="mt-3 rounded-xl text-xs"
          >
            {uploadError}
          </Alert>
        )}

        <form onSubmit={handleUploadSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {/* Semester Selector */}
            <div>
              <label htmlFor="uploadSem" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Semester
              </label>
              <select
                id="uploadSem"
                value={uploadSemester}
                onChange={(e) => setUploadSemester(Number(e.target.value))}
                required
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              >
                {SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject Name Input */}
            <div>
              <label htmlFor="uploadSubject" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Subject Name
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <BookOpen className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="uploadSubject"
                  type="text"
                  placeholder="e.g. Anatomy and Physiology"
                  value={uploadSubject}
                  onChange={(e) => setUploadSubject(e.target.value)}
                  onBlur={() => setUploadSubject(toTitleCase(uploadSubject))}
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
              {uploadSubject && (
                <span className="mt-1 block text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                  Preview: {toTitleCase(uploadSubject)}
                </span>
              )}
            </div>

            {/* Document Display Name Input */}
            <div>
              <label htmlFor="uploadDisplayName" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Document Display Name
              </label>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <FileText className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="uploadDisplayName"
                  type="text"
                  placeholder="e.g. Clinical Notes Module 1"
                  value={uploadDisplayName}
                  onChange={(e) => setUploadDisplayName(e.target.value)}
                  onBlur={() =>
                    setUploadDisplayName(toTitleCase(uploadDisplayName))
                  }
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
              {uploadDisplayName && (
                <span className="mt-1 block text-[11px] font-semibold text-teal-600 dark:text-teal-400">
                  Preview: {toTitleCase(uploadDisplayName)}
                </span>
              )}
            </div>
          </div>

          {/* File Dropzone Input */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Document (.pdf, .docx, .doc)
            </label>

            <div
              onClick={() => fileInputRef.current?.click()}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center transition-all duration-200 active:scale-[0.99] ${
                selectedFile
                  ? "border-teal-500 bg-teal-500/10 dark:border-teal-400 dark:bg-teal-950/20"
                  : "border-slate-300/80 bg-slate-50/60 hover:border-teal-500/60 hover:bg-teal-50/40 dark:border-slate-700/80 dark:bg-slate-800/40 dark:hover:border-teal-500/60 dark:hover:bg-slate-800/80"
              }`}
            >
              <input
                ref={fileInputRef}
                id="pdfFileInput"
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                onChange={handleFileChange}
                className="hidden"
              />

              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-500/15 text-teal-600 transition-transform duration-200 group-hover:scale-110 dark:bg-teal-500/25 dark:text-teal-300">
                <FileText className="h-6 w-6" />
              </div>

              {selectedFile ? (
                <div className="mt-2.5 text-center">
                  <p className="font-heading text-xs font-bold text-teal-700 dark:text-teal-300">
                    {selectedFile.name}
                  </p>
                  <p className="text-[11px] text-slate-400 dark:text-slate-500">
                    {formatFileSize(selectedFile.size)} &bull; Ready for upload
                  </p>
                  <span className="mt-1.5 inline-block rounded-full bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/25 dark:text-teal-300">
                    Click to change file
                  </span>
                </div>
              ) : (
                <div className="mt-2 text-center">
                  <p className="font-heading text-xs font-bold text-slate-700 dark:text-slate-200">
                    Click to choose file or drag and drop here
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                    PDF or Word (.docx) documents up to 50MB
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-5 text-sm font-bold text-white shadow-md shadow-teal-500/25 transition-all duration-200 hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
            >
              {uploading ? (
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span>Uploading...</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <Upload className="h-4 w-4" />
                  <span>Upload Document</span>
                </div>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* PDF Management Table Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-5">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3.5 dark:border-slate-800/80 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
              Archive Documents Repository
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Manage existing PDF notes, edit metadata, and delete documents.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter by Semester */}
            <div className="w-32 sm:w-36">
              <select
                value={filterSemester}
                onChange={(e) => setFilterSemester(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white"
              >
                <option value="all">All Semesters</option>
                {SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>

            {/* Search filter */}
            <div className="relative w-44 sm:w-52">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <input
                type="text"
                placeholder="Filter title/subject..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-8 pr-2.5 text-xs font-medium text-slate-900 transition-all placeholder:text-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white"
              />
            </div>
          </div>
        </div>

        {loadingPdfs ? (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-2">
            <Spinner size="lg" color="info" />
            <p className="text-xs text-slate-500">Loading documents...</p>
          </div>
        ) : filteredPdfs.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No PDFs found matching your filters.
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2.5">Display Name</th>
                  <th className="px-3 py-2.5">Subject</th>
                  <th className="px-3 py-2.5">Semester</th>
                  <th className="px-3 py-2.5">Size</th>
                  <th className="px-3 py-2.5">Uploaded</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredPdfs.map((pdf) => (
                  <tr
                    key={pdf._id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-1.5">
                        <span>{pdf.displayName}</span>
                        {isDocxDocument(pdf) ? (
                          <span className="inline-flex items-center rounded-md bg-blue-500/10 px-1.5 py-0.5 text-[9px] font-extrabold text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                            DOCX
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-rose-500/10 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-600 dark:bg-rose-500/20 dark:text-rose-400">
                            PDF
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-teal-600 dark:text-teal-400 font-medium">
                      {pdf.subject}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center rounded-lg bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                        Sem {pdf.semester}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-400 dark:text-slate-500">
                      {formatFileSize(pdf.fileSize)}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-400 dark:text-slate-500">
                      {formatUploadDate(pdf.createdAt)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* View inline button (PDF documents only) */}
                        {isPdfDocument(pdf) && (
                          <button
                            type="button"
                            onClick={() =>
                              window.open(getPdfViewUrl(pdf._id), "_blank")
                            }
                            title="Open PDF in New Tab"
                            className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-600 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {/* Download button (Both PDF and DOCX) */}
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
                          title={isDocxDocument(pdf) ? "Download Word Document" : "Download PDF"}
                          className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-600 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-teal-400"
                        >
                          <Download className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                        </button>

                        {/* Edit metadata button */}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(pdf)}
                          title="Edit"
                          className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-600 transition-all duration-150 hover:border-blue-500/50 hover:bg-blue-50/50 hover:text-blue-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-blue-400"
                        >
                          <Edit className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        </button>

                        {/* Delete button */}
                        <button
                          type="button"
                          onClick={() => setDeletingPdf(pdf)}
                          title="Delete"
                          className="rounded-lg border border-red-200/80 bg-red-50/60 p-1.5 text-red-600 transition-all duration-150 hover:bg-red-100 active:scale-95 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-400 dark:hover:bg-red-900/50"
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

      {/* ========================================================================= */}
      {/* CUSTOM EDIT METADATA MODAL (Cute, high contrast, backdrop blur)            */}
      {/* ========================================================================= */}
      {editingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800/80">
              <h3 className="font-heading text-base font-extrabold text-slate-900 dark:text-white">
                Edit PDF Metadata
              </h3>
              <button
                type="button"
                onClick={() => setEditingPdf(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <Alert color="failure" className="mt-3 rounded-xl text-xs">
                {editError}
              </Alert>
            )}

            <div className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="editSem" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Semester
                </label>
                <select
                  id="editSem"
                  value={editSemester}
                  onChange={(e) => setEditSemester(Number(e.target.value))}
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                >
                  {SEMESTERS.map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="editSubj" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject Name
                </label>
                <input
                  id="editSubj"
                  type="text"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  onBlur={() => setEditSubject(toTitleCase(editSubject))}
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>

              <div>
                <label htmlFor="editTitle" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Display Name
                </label>
                <input
                  id="editTitle"
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  onBlur={() => setEditDisplayName(toTitleCase(editDisplayName))}
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setEditingPdf(null)}
                className="rounded-xl border border-slate-300/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={editSaving}
                className="rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:from-teal-600 hover:to-emerald-600 active:scale-95 disabled:opacity-50"
              >
                {editSaving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CUSTOM DELETE CONFIRMATION MODAL (Cute & crystal clear)                   */}
      {/* ========================================================================= */}
      {deletingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800/80 dark:bg-slate-900">
            <div className="text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 text-red-600 dark:bg-red-500/20 dark:text-red-400 animate-float-gentle">
                <Trash2 className="h-7 w-7" />
              </div>

              <h4 className="font-heading mt-3.5 text-base font-extrabold text-slate-900 dark:text-white">
                Delete "{deletingPdf?.displayName}"?
              </h4>

              <p className="mt-1.5 text-xs text-slate-400 dark:text-slate-500">
                This document will be permanently removed from server storage and database.
              </p>

              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setDeletingPdf(null)}
                  className="rounded-xl border border-slate-300/80 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleteProcessing}
                  className="rounded-xl bg-gradient-to-r from-red-500 to-rose-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-all hover:from-red-600 hover:to-rose-700 active:scale-95 disabled:opacity-50"
                >
                  {deleteProcessing ? "Deleting..." : "Yes, Delete PDF"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PdfManagementSection;
