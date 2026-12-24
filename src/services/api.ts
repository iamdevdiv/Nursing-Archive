import axios from "axios";

// Base API URL: uses VITE_API_URL or defaults to same-origin /api in production, or localhost:5000 in dev
const API_BASE_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined" && window.location.hostname === "localhost"
    ? "http://localhost:5000/api"
    : "/api");

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Helper to get active admin token from localStorage or sessionStorage
export const getAdminToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return (
    localStorage.getItem("nursing_admin_token") ||
    sessionStorage.getItem("nursing_admin_token")
  );
};

// Helper to get active student token
export const getStudentToken = (): string | null => {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("nursing_student_token");
};

// Attach JWT token from localStorage/sessionStorage if present
api.interceptors.request.use(
  (config) => {
    const token = getAdminToken() || getStudentToken();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle unauthenticated responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if invalid
      const isAdminRoute = window.location.pathname.startsWith("/admin");
      if (isAdminRoute) {
        localStorage.removeItem("nursing_admin_token");
        sessionStorage.removeItem("nursing_admin_token");
      }
    }
    return Promise.reject(error);
  }
);

export interface PdfItem {
  _id: string;
  displayName: string;
  subject: string;
  semester: number;
  filename: string;
  originalName: string;
  fileSize: number;
  mimeType: string;
  originalFormat?: "pdf" | "docx" | "doc";
  hasPdf?: boolean;
  hasDocx?: boolean;
  pdfKey?: string | null;
  docxKey?: string | null;
  pdfFileSize?: number;
  docxFileSize?: number;
  activeFormat?: "pdf" | "docx";
  createdAt: string;
  updatedAt: string;
}

export interface UserItem {
  _id: string;
  customId: string;
  name: string;
  isActive: boolean;
  createdAt: string;
}

export interface AdminStats {
  totalPdfs: number;
  totalSubjects: number;
  totalUsers: number;
  activeUsers: number;
  authMode: "universal" | "user_based";
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  storageBytes: number;
}

export const getApiBaseUrl = () => API_BASE_URL;

// A plain browser navigation (a clicked link, window.open) cannot carry an
// Authorization header, so these direct-link URLs carry the token in the
// query string instead. The server accepts either.
const withToken = (url: string) => {
  const token = getAdminToken() || getStudentToken();
  if (!token) return url;
  return `${url}${url.includes("?") ? "&" : "?"}token=${encodeURIComponent(token)}`;
};

// Helper to construct PDF direct view URL (without download)
export const getPdfViewUrl = (id: string) => withToken(`${API_BASE_URL}/pdfs/${id}/view`);

// Helper to open PDF viewer directly in a new tab without Service Worker navigation capture
export const openPdfViewer = async (id: string) => {
  try {
    const res = await api.get(`/pdfs/${id}/view-url`);
    if (res.data?.success && res.data?.url?.startsWith("http")) {
      window.open(res.data.url, "_blank");
      return;
    }
  } catch (e) {
    console.warn("Direct view-url fetch failed, using fallback view route:", e);
  }
  window.open(getPdfViewUrl(id), "_blank");
};

// Helper to construct direct download URL (uses document's active format or specific format)
export const getPdfDownloadUrl = (id: string, format?: "pdf" | "docx") =>
  withToken(format ? `${API_BASE_URL}/pdfs/${id}/download?format=${format}` : `${API_BASE_URL}/pdfs/${id}/download`);

// Helper for admin to download specific format (PDF or DOCX)
export const getAdminFormatDownloadUrl = (id: string, format: "pdf" | "docx") =>
  withToken(`${API_BASE_URL}/pdfs/${id}/download?format=${format}`);

// Helper to check if a document is displayed as a PDF to the user (supports inline viewing)
export const isPdfDocument = (doc: {
  activeFormat?: "pdf" | "docx" | string;
  originalFormat?: "pdf" | "docx" | "doc" | string;
  hasPdf?: boolean;
  pdfKey?: string | null;
  filename?: string;
  originalName?: string;
  mimeType?: string;
  displayName?: string;
}): boolean => {
  if (doc.activeFormat === "docx") return false;
  if (doc.originalFormat === "docx" || doc.originalFormat === "doc") {
    // DOCX original ONLY counts as PDF if pdfKey is present or hasPdf is true
    return Boolean(doc.pdfKey || doc.hasPdf);
  }
  if (doc.activeFormat === "pdf") return true;
  if (doc.hasPdf === true) return true;
  if (doc.mimeType === "application/pdf") return true;
  const name = (doc.originalName || doc.filename || doc.displayName || "").toLowerCase();
  return name.endsWith(".pdf");
};

// Helper to check if a document is displayed as a Word Document (DOCX / DOC)
export const isDocxDocument = (doc: {
  activeFormat?: "pdf" | "docx" | string;
  originalFormat?: "pdf" | "docx" | "doc" | string;
  hasPdf?: boolean;
  pdfKey?: string | null;
  filename?: string;
  originalName?: string;
  mimeType?: string;
  displayName?: string;
}): boolean => {
  return !isPdfDocument(doc);
};

export default api;
