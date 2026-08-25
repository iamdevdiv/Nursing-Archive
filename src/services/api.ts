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

// Attach JWT token from localStorage if present
api.interceptors.request.use(
  (config) => {
    const adminToken = localStorage.getItem("nursing_admin_token");
    const studentToken = localStorage.getItem("nursing_student_token");

    const token = adminToken || studentToken;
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
  storageBytes: number;
}

export const getApiBaseUrl = () => API_BASE_URL;

// Helper to construct PDF direct view URL (without download)
export const getPdfViewUrl = (id: string) => `${API_BASE_URL}/pdfs/${id}/view`;

// Helper to construct PDF direct download URL
export const getPdfDownloadUrl = (id: string) => `${API_BASE_URL}/pdfs/${id}/download`;

export default api;
