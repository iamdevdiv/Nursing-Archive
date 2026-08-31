import React, { useState, useEffect, useRef, useMemo } from "react";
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
  Sparkles,
} from "lucide-react";

import api, {
  PdfItem,
  getPdfViewUrl,
  openPdfViewer,
  getPdfDownloadUrl,
  getAdminFormatDownloadUrl,
  isPdfDocument,
  isDocxDocument,
} from "../../services/api";
import axios from "axios";
import { formatFileSize, formatUploadDate } from "../../utils/dateFormatter";

const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export const PdfManagementSection: React.FC = () => {
  // Upload Form State
  const [uploadSemester, setUploadSemester] = useState<number>(1);
  const [uploadSubject, setUploadSubject] = useState<string>("");
  const [uploadDisplayName, setUploadDisplayName] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [autoConvertToPdf, setAutoConvertToPdf] = useState<boolean>(true);
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadPhase, setUploadPhase] = useState<"idle" | "uploading" | "converting" | "saving">("idle");
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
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
  const [editActiveFormat, setEditActiveFormat] = useState<"pdf" | "docx">("pdf");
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

  // Existing subjects for the selected upload semester
  const availableSubjectsForUpload = useMemo(() => {
    const set = new Set<string>();
    pdfsList.forEach((pdf) => {
      if (pdf.semester === uploadSemester && pdf.subject && pdf.subject.trim()) {
        set.add(pdf.subject.trim());
      }
    });
    return Array.from(set).sort();
  }, [pdfsList, uploadSemester]);

  // Existing subjects for the selected edit semester
  const availableSubjectsForEdit = useMemo(() => {
    const set = new Set<string>();
    pdfsList.forEach((pdf) => {
      if (pdf.semester === editSemester && pdf.subject && pdf.subject.trim()) {
        set.add(pdf.subject.trim());
      }
    });
    return Array.from(set).sort();
  }, [pdfsList, editSemester]);

  // Is selected file a DOCX / DOC
  const isSelectedFileDocx = selectedFile
    ? selectedFile.name.toLowerCase().endsWith(".docx") ||
      selectedFile.name.toLowerCase().endsWith(".doc") ||
      selectedFile.type.includes("word")
    : false;

  // Process selected or dropped file
  const processFile = (file: File) => {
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
        setUploadDisplayName(cleanName.trim());
      }
    } else {
      setUploadError("Only PDF (.pdf) and Word documents (.docx, .doc) are supported!");
      setSelectedFile(null);
    }
  };

  // Handle File Input Change
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Drag and Drop Event Handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  // Handle Upload Submission (Direct to Cloudflare R2 or local fallback)
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);

    if (!selectedFile) {
      setUploadError("Please select a document file to upload");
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
    setUploadProgress(0);
    setUploadPhase("uploading");

    try {
      // Step 1: Request presigned upload URL from backend
      const urlRes = await api.post("/pdfs/upload-url", {
        originalName: selectedFile.name,
        mimeType: selectedFile.type || "application/pdf",
      });

      if (urlRes.data.success && urlRes.data.useDirectUpload) {
        // Step 2a: Direct Browser-to-Cloudflare-R2 Upload with progress tracking
        await axios.put(urlRes.data.uploadUrl, selectedFile, {
          headers: {
            "Content-Type": selectedFile.type || "application/octet-stream",
          },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setUploadProgress(percent);
              if (percent >= 100) {
                if (isSelectedFileDocx && autoConvertToPdf) {
                  setUploadPhase("converting");
                } else {
                  setUploadPhase("saving");
                }
              }
            }
          },
        });

        if (isSelectedFileDocx && autoConvertToPdf) {
          setUploadPhase("converting");
        } else {
          setUploadPhase("saving");
        }

        // Step 3a: Register metadata in MongoDB (Triggering Adobe auto-conversion if DOCX)
        const saveRes = await api.post("/pdfs/save-metadata", {
          semester: uploadSemester,
          subject: uploadSubject.trim(),
          displayName: uploadDisplayName.trim(),
          r2Key: urlRes.data.key,
          fileSize: selectedFile.size,
          originalName: selectedFile.name,
          mimeType: selectedFile.type || "application/octet-stream",
          autoConvert: autoConvertToPdf,
        });

        if (saveRes.data.success) {
          setUploadProgress(100);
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
        // Step 2b: Fallback Server-Side Upload with progress tracking
        const formData = new FormData();
        formData.append("file", selectedFile);
        formData.append("semester", uploadSemester.toString());
        formData.append("subject", uploadSubject.trim());
        formData.append("displayName", uploadDisplayName.trim());
        formData.append("autoConvert", autoConvertToPdf.toString());

        const res = await api.post("/pdfs/upload", formData, {
          headers: { "Content-Type": "multipart/form-data" },
          onUploadProgress: (progressEvent) => {
            if (progressEvent.total) {
              const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
              setUploadProgress(percent);
              if (percent >= 100) {
                setUploadPhase("saving");
              }
            }
          },
        });

        if (res.data.success) {
          setUploadProgress(100);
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
        err.response?.data?.message || err.message || "Failed to upload document. Please try again."
      );
    } finally {
      setUploading(false);
      setUploadPhase("idle");
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = (pdf: PdfItem) => {
    setEditingPdf(pdf);
    setEditSemester(pdf.semester);
    setEditSubject(pdf.subject);
    setEditDisplayName(pdf.displayName);
    setEditActiveFormat(pdf.activeFormat || (pdf.hasPdf ? "pdf" : "docx"));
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
        subject: editSubject.trim(),
        displayName: editDisplayName.trim(),
        activeFormat: editActiveFormat,
      });

      if (res.data.success) {
        setEditingPdf(null);
        fetchPdfs();
      }
    } catch (err: any) {
      setEditError(err.response?.data?.message || "Failed to update document");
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
    } catch (err) {
      console.error("Failed to delete PDF:", err);
    } finally {
      setDeleteProcessing(false);
    }
  };

  // Filtered PDFs based on search query
  const filteredPdfs = pdfsList.filter((pdf) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      pdf.displayName.toLowerCase().includes(q) ||
      pdf.subject.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* UPLOAD FORM CARD (With direct R2 upload & Adobe auto-convert toggle)       */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="border-b border-slate-100 pb-3 dark:border-slate-800/80">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
              <Upload className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                Upload Curriculum Documents
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Supports PDF (.pdf) and Word (.docx, .doc) files with automatic Adobe PDF conversion.
              </p>
            </div>
          </div>
        </div>

        {uploadSuccess && (
          <Alert color="success" className="mt-4 rounded-xl text-xs" onDismiss={() => setUploadSuccess(null)}>
            <div className="flex items-center gap-1.5">
              <CheckCircle className="h-4 w-4 flex-shrink-0" />
              <span>{uploadSuccess}</span>
            </div>
          </Alert>
        )}

        {uploadError && (
          <Alert color="failure" className="mt-4 rounded-xl text-xs" onDismiss={() => setUploadError(null)}>
            <div className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              <span>{uploadError}</span>
            </div>
          </Alert>
        )}

        <form onSubmit={handleUploadSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
            {/* Semester Select Dropdown */}
            <div>
              <label htmlFor="uploadSemester" className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Target Semester
              </label>
              <select
                id="uploadSemester"
                value={uploadSemester}
                onChange={(e) => setUploadSemester(Number(e.target.value))}
                className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
              >
                {SEMESTERS.map((sem) => (
                  <option key={sem} value={sem}>
                    Semester {sem}
                  </option>
                ))}
              </select>
            </div>

            {/* Subject Name Input with existing subject suggestions */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label htmlFor="uploadSubject" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Subject Name
                </label>
                {availableSubjectsForUpload.length > 0 && (
                  <span className="text-[10px] font-semibold text-teal-600 dark:text-teal-400">
                    {availableSubjectsForUpload.length} in Sem {uploadSemester}
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                  <BookOpen className="h-4 w-4 text-slate-400" />
                </div>
                <input
                  id="uploadSubject"
                  type="text"
                  list="upload-subjects-datalist"
                  placeholder={
                    availableSubjectsForUpload.length > 0
                      ? "Choose existing or type new..."
                      : "e.g. Anatomy and Physiology"
                  }
                  value={uploadSubject}
                  onChange={(e) => setUploadSubject(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
                <datalist id="upload-subjects-datalist">
                  {availableSubjectsForUpload.map((subj) => (
                    <option key={subj} value={subj} />
                  ))}
                </datalist>
              </div>

              {/* Quick Select Chips from Existing Subjects */}
              {availableSubjectsForUpload.length > 0 && (
                <div className="mt-1.5 flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-slate-400 dark:text-slate-500">Existing:</span>
                  {availableSubjectsForUpload.map((subj) => (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => setUploadSubject(subj)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-all ${
                        uploadSubject.trim() === subj
                          ? "bg-teal-500 text-white shadow-xs"
                          : "bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-750"
                      }`}
                    >
                      {subj}
                    </button>
                  ))}
                </div>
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
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 pl-9 pr-3 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>
            </div>
          </div>

          {/* File Dropzone Input */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Select Document (.pdf, .docx, .doc)
            </label>
            <div
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-all duration-200 ${
                isDragging
                  ? "scale-[1.01] border-teal-500 bg-teal-500/10 shadow-lg shadow-teal-500/10 ring-4 ring-teal-500/20 dark:bg-teal-950/40"
                  : selectedFile
                  ? "border-teal-500 bg-teal-50/30 dark:border-teal-500 dark:bg-teal-950/20"
                  : "border-slate-300/80 bg-slate-50/50 hover:border-teal-500/60 hover:bg-slate-50 dark:border-slate-700/80 dark:bg-slate-800/50 dark:hover:border-teal-500/60 dark:hover:bg-slate-800"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                onChange={handleFileChange}
                className="hidden"
              />

              {selectedFile ? (
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-white shadow-md shadow-teal-500/20">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-slate-500">
                      {formatFileSize(selectedFile.size)} • Click or drop new file to replace
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="ml-2 rounded-lg p-1 text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-2xl transition-transform dark:bg-teal-500/20 dark:text-teal-400 ${
                      isDragging
                        ? "scale-125 bg-teal-500 text-white shadow-md shadow-teal-500/30 animate-bounce"
                        : "bg-teal-500/10 text-teal-600 group-hover:scale-110"
                    }`}
                  >
                    <Upload className="h-5 w-5" />
                  </div>
                  <p className="mt-2.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                    {isDragging
                      ? "Drop your PDF or Word document here!"
                      : "Click to browse or drop PDF / Word (.docx) file here"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                    Supports documents up to 50 MB
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Active Upload Progress Bar & Percentage */}
          {uploading && (
            <div className="rounded-2xl border border-teal-500/30 bg-teal-50/50 p-4 dark:border-teal-800/60 dark:bg-teal-950/30 animate-fadeIn">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <Spinner size="sm" color="info" />
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {uploadPhase === "uploading" && (
                      <span>
                        Uploading to cloud storage...{" "}
                        <span className="text-teal-600 dark:text-teal-400 font-extrabold">{uploadProgress}%</span>
                      </span>
                    )}
                    {uploadPhase === "converting" && (
                      <span className="flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                        <Sparkles className="h-3.5 w-3.5 animate-spin text-teal-500" />
                        Converting DOCX to PDF (Adobe API)...
                      </span>
                    )}
                    {uploadPhase === "saving" && (
                      <span>Finalizing &amp; saving document...</span>
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="font-heading text-xs font-black text-teal-600 dark:text-teal-400">
                    {uploadProgress}%
                  </span>
                </div>
              </div>

              {/* Progress Bar Track */}
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-slate-200/90 dark:bg-slate-800">
                <div
                  className={`h-full rounded-full bg-gradient-to-r from-teal-500 via-emerald-400 to-teal-500 transition-all duration-200 ease-out shadow-sm shadow-teal-500/40 ${
                    uploadPhase === "converting" ? "animate-pulse" : ""
                  }`}
                  style={{ width: `${Math.max(uploadProgress, 4)}%` }}
                />
              </div>

              {/* Byte Size / Details */}
              {selectedFile && uploadProgress > 0 && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
                  <span>
                    {formatFileSize((selectedFile.size * uploadProgress) / 100)} / {formatFileSize(selectedFile.size)}
                  </span>
                  <span>
                    {uploadPhase === "converting"
                      ? "Processing high-fidelity PDF"
                      : uploadProgress === 100
                      ? "Upload complete"
                      : `${selectedFile.name}`}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Bottom Actions Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {isSelectedFileDocx ? (
              <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-teal-200/80 bg-teal-50/60 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-teal-50 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-slate-200 animate-fadeIn">
                <Sparkles className="h-4 w-4 text-teal-600 dark:text-teal-400 shrink-0" />
                <span>Auto-convert to PDF</span>
                <div className="relative inline-flex items-center ml-1">
                  <input
                    type="checkbox"
                    checked={autoConvertToPdf}
                    onChange={(e) => setAutoConvertToPdf(e.target.checked)}
                    className="peer sr-only"
                  />
                  <div className="peer h-5 w-9 rounded-full bg-slate-300/80 after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-gray-300 after:bg-white after:transition-all after:content-[''] peer-checked:bg-teal-500 peer-checked:after:translate-x-full peer-checked:after:border-white peer-focus:outline-none dark:bg-slate-700"></div>
                </div>
              </label>
            ) : (
              <div />
            )}

            <button
              type="submit"
              disabled={uploading || !selectedFile}
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-500 px-6 font-heading text-xs font-bold text-white shadow-md shadow-teal-500/20 transition-all hover:from-teal-600 hover:to-emerald-600 hover:shadow-lg hover:shadow-teal-500/30 active:scale-95 disabled:opacity-50"
            >
              {uploading ? (
                <>
                  <Spinner size="sm" />
                  <span>
                    {uploadPhase === "converting"
                      ? "Converting to PDF..."
                      : uploadPhase === "saving"
                      ? "Saving Document..."
                      : `Uploading (${uploadProgress}%)...`}
                  </span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Upload &amp; Save Document</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* ========================================================================= */}
      {/* MANAGE DOCUMENTS TABLE CARD                                              */}
      {/* ========================================================================= */}
      <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-sm backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-900/90 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
              Archived Documents ({filteredPdfs.length})
            </h3>
            <p className="text-xs text-slate-400 dark:text-slate-500">
              Manage uploaded lecture notes, toggle student display formats, or download copies.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Filter by Semester */}
            <select
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
              className="h-9 rounded-xl border border-slate-300/80 bg-slate-50/80 px-2.5 text-xs font-semibold text-slate-700 transition-all focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-slate-300 dark:focus:border-teal-500 dark:focus:bg-slate-900"
            >
              <option value="all">All Semesters</option>
              {SEMESTERS.map((sem) => (
                <option key={sem} value={sem}>
                  Semester {sem}
                </option>
              ))}
            </select>

            {/* Search Input */}
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <input
                type="text"
                placeholder="Search notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-40 rounded-xl border border-slate-300/80 bg-slate-50/80 pl-8 pr-3 text-xs font-medium text-slate-900 transition-all focus:w-52 focus:border-teal-500 focus:bg-white focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:placeholder-slate-400 dark:focus:border-teal-500 dark:focus:bg-slate-900 sm:w-48"
              />
            </div>
          </div>
        </div>

        {loadingPdfs ? (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-2">
            <Spinner size="md" color="info" />
            <p className="text-xs text-slate-500">Loading documents...</p>
          </div>
        ) : filteredPdfs.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            {searchQuery
              ? `No notes matching "${searchQuery}" found.`
              : "No documents uploaded for this semester yet."}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800/80 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="px-3.5 py-3">Document Title</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Formats &amp; Student View</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Subject</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Semester</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Size</th>
                  <th className="px-3.5 py-3 whitespace-nowrap">Uploaded</th>
                  <th className="px-3.5 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredPdfs.map((pdf) => (
                  <tr
                    key={pdf._id}
                    className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-3.5 py-3 font-semibold text-slate-900 dark:text-white max-w-xs sm:max-w-sm">
                      <span className="break-words">{pdf.displayName}</span>
                    </td>

                    {/* Format Badge with Student Active View Indicator */}
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        {pdf.hasPdf && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${
                              pdf.activeFormat === "pdf" || !pdf.activeFormat
                                ? "bg-rose-500/15 text-rose-600 ring-1 ring-rose-500/30 dark:bg-rose-500/25 dark:text-rose-300"
                                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                            }`}
                            title={
                              pdf.activeFormat === "pdf" || !pdf.activeFormat
                                ? "Visible to students as PDF (Inline Viewer enabled)"
                                : "PDF available in archive"
                            }
                          >
                            <span>PDF</span>
                            {pdf.activeFormat === "pdf" || !pdf.activeFormat ? (
                              <span className="rounded-sm bg-rose-500/20 px-1 py-0.2 text-[8px] uppercase tracking-wider text-rose-700 dark:text-rose-200">Active</span>
                            ) : null}
                          </span>
                        )}

                        {pdf.hasDocx && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold whitespace-nowrap ${
                              pdf.activeFormat === "docx"
                                ? "bg-blue-500/15 text-blue-600 ring-1 ring-blue-500/30 dark:bg-blue-500/25 dark:text-blue-300"
                                : "bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"
                            }`}
                            title={
                              pdf.activeFormat === "docx"
                                ? "Visible to students as DOCX (Download only)"
                                : "Original Word file available in archive"
                            }
                          >
                            <span>DOCX</span>
                            {pdf.activeFormat === "docx" ? (
                              <span className="rounded-sm bg-blue-500/20 px-1 py-0.2 text-[8px] uppercase tracking-wider text-blue-700 dark:text-blue-200">Active</span>
                            ) : null}
                          </span>
                        )}

                        {!pdf.hasDocx && !pdf.hasPdf && (
                          <span className="inline-flex items-center rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-extrabold text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 whitespace-nowrap">
                            PDF
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-3.5 py-3 text-teal-600 dark:text-teal-400 font-medium whitespace-nowrap">
                      {pdf.subject}
                    </td>
                    <td className="px-3.5 py-3 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-lg bg-teal-500/10 px-2 py-0.5 text-[10px] font-bold text-teal-700 dark:bg-teal-500/15 dark:text-teal-300">
                        Sem {pdf.semester}
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      {formatFileSize(pdf.fileSize)}
                    </td>
                    <td className="px-3.5 py-3 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                      {formatUploadDate(pdf.createdAt)}
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* View inline button (Only available when PDF version exists) */}
                        {pdf.hasPdf !== false && (
                          <button
                            type="button"
                            onClick={() => openPdfViewer(pdf._id)}
                            title="Open PDF in New Tab"
                            className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-slate-600 transition-all duration-150 hover:border-teal-500/50 hover:bg-teal-50/50 hover:text-teal-600 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500/50 dark:hover:text-teal-400"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {/* Download PDF button */}
                        {pdf.hasPdf !== false && (
                          <button
                            type="button"
                            onClick={() => {
                              const link = document.createElement("a");
                              link.href = getAdminFormatDownloadUrl(pdf._id, "pdf");
                              link.download = `${pdf.displayName}.pdf`;
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                            }}
                            title="Download PDF"
                            className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-rose-600 transition-all duration-150 hover:border-rose-500/50 hover:bg-rose-50/50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-rose-400"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {/* Download Original DOCX button (if available) */}
                        {pdf.hasDocx && (
                          <button
                            type="button"
                            onClick={() => {
                              const link = document.createElement("a");
                              link.href = getAdminFormatDownloadUrl(pdf._id, "docx");
                              link.download = `${pdf.displayName}.docx`;
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                            }}
                            title="Download Original Word (.docx)"
                            className="rounded-lg border border-slate-200/80 bg-white p-1.5 text-blue-600 transition-all duration-150 hover:border-blue-500/50 hover:bg-blue-50/50 active:scale-95 dark:border-slate-700/80 dark:bg-slate-800 dark:text-blue-400"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {/* Edit metadata & toggle format button */}
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(pdf)}
                          title="Edit Document & Toggle View Format"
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
      {/* EDIT DOCUMENT & FORMAT TOGGLE MODAL                                      */}
      {/* ========================================================================= */}
      {editingPdf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200/80 bg-white p-6 shadow-2xl dark:border-slate-800/80 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                  <Edit className="h-4 w-4" />
                </div>
                <h3 className="font-heading text-sm font-extrabold text-slate-900 dark:text-white sm:text-base">
                  Edit Document Metadata
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingPdf(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="editSubj" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Subject Name
                  </label>
                  {availableSubjectsForEdit.length > 0 && (
                    <span className="text-[10px] font-semibold text-teal-600 dark:text-teal-400">
                      {availableSubjectsForEdit.length} in Sem {editSemester}
                    </span>
                  )}
                </div>
                <input
                  id="editSubj"
                  type="text"
                  list="edit-subjects-datalist"
                  placeholder={
                    availableSubjectsForEdit.length > 0
                      ? "Choose existing or type new..."
                      : "Subject Name"
                  }
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
                <datalist id="edit-subjects-datalist">
                  {availableSubjectsForEdit.map((subj) => (
                    <option key={subj} value={subj} />
                  ))}
                </datalist>

                {/* Quick Select Chips from Existing Subjects */}
                {availableSubjectsForEdit.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] text-slate-400 dark:text-slate-500">Existing:</span>
                    {availableSubjectsForEdit.map((subj) => (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setEditSubject(subj)}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold transition-all ${
                          editSubject.trim() === subj
                            ? "bg-teal-500 text-white shadow-xs"
                            : "bg-slate-100 text-slate-600 hover:bg-teal-50 hover:text-teal-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-750"
                        }`}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                )}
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
                  required
                  className="h-10 w-full rounded-xl border border-slate-300/80 bg-slate-50/80 px-3 py-2 text-sm font-medium text-slate-900 transition-all focus:border-teal-500 focus:ring-4 focus:ring-teal-500/15 dark:border-slate-700/80 dark:bg-slate-800/80 dark:text-white dark:focus:border-teal-500 dark:focus:bg-slate-900"
                />
              </div>

              {/* Student View Format Toggle (Only visible if document has both formats) */}
              {editingPdf?.hasDocx && editingPdf?.hasPdf && (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800/80 dark:bg-slate-800/60">
                  <label className="mb-1.5 block text-xs font-bold text-slate-900 dark:text-white">
                    Format Shown to Students
                  </label>
                  <p className="mb-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Choose whether students view this note as a PDF (with inline viewer) or as the original Word document.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditActiveFormat("pdf")}
                      className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                        editActiveFormat === "pdf"
                          ? "border-teal-500 bg-white text-teal-700 ring-2 ring-teal-500/20 shadow-sm dark:bg-slate-900 dark:text-teal-300"
                          : "border-slate-200/80 bg-transparent text-slate-500 hover:bg-white dark:border-slate-700/80 dark:hover:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      <span className="text-xs font-bold">PDF Format</span>
                      <span className="text-[10px] text-slate-400">Inline Viewer + Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditActiveFormat("docx")}
                      className={`flex flex-col items-center justify-center rounded-xl border p-2.5 text-center transition-all ${
                        editActiveFormat === "docx"
                          ? "border-blue-500 bg-white text-blue-700 ring-2 ring-blue-500/20 shadow-sm dark:bg-slate-900 dark:text-blue-300"
                          : "border-slate-200/80 bg-transparent text-slate-500 hover:bg-white dark:border-slate-700/80 dark:hover:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      <span className="text-xs font-bold">DOCX Format</span>
                      <span className="text-[10px] text-slate-400">Download Only</span>
                    </button>
                  </div>
                </div>
              )}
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
      {/* CUSTOM DELETE CONFIRMATION MODAL                                         */}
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
                This document (and all associated PDF &amp; DOCX files in R2 storage) will be permanently removed.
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
                  {deleteProcessing ? "Deleting..." : "Yes, Delete Document"}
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
