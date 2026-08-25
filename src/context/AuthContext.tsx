import React, { createContext, useContext, useState, useEffect } from "react";
import api from "../services/api";

interface StudentUser {
  role: "universal" | "student" | "admin";
  userId?: string;
  name?: string;
}

interface AuthContextType {
  authMode: "universal" | "user_based";
  isStudentAuthenticated: boolean;
  studentUser: StudentUser | null;
  isAdminAuthenticated: boolean;
  loading: boolean;
  studentLogin: (credentials: { password: string; userId?: string }) => Promise<{ success: boolean; message?: string }>;
  adminLogin: (password: string) => Promise<{ success: boolean; message?: string }>;
  studentLogout: () => void;
  adminLogout: () => void;
  refreshAuthMode: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authMode, setAuthMode] = useState<"universal" | "user_based">("universal");
  const [isStudentAuthenticated, setIsStudentAuthenticated] = useState<boolean>(false);
  const [studentUser, setStudentUser] = useState<StudentUser | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const fetchAuthMode = async () => {
    try {
      const res = await api.get("/auth/mode");
      if (res.data && res.data.authMode) {
        setAuthMode(res.data.authMode);
      }
    } catch (err) {
      console.warn("Failed to fetch auth mode:", err);
    }
  };

  const verifySessions = async () => {
    setLoading(true);
    await fetchAuthMode();

    const studentToken = localStorage.getItem("nursing_student_token");
    const adminToken = localStorage.getItem("nursing_admin_token");

    // Verify student token
    if (studentToken) {
      try {
        const res = await api.get("/auth/me", {
          headers: { Authorization: `Bearer ${studentToken}` },
        });
        if (res.data.success) {
          setIsStudentAuthenticated(true);
          setStudentUser(res.data.user);
        } else {
          localStorage.removeItem("nursing_student_token");
          setIsStudentAuthenticated(false);
        }
      } catch (err) {
        localStorage.removeItem("nursing_student_token");
        setIsStudentAuthenticated(false);
      }
    }

    // Verify admin token
    if (adminToken) {
      try {
        const res = await api.get("/auth/admin-me", {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        if (res.data.success) {
          setIsAdminAuthenticated(true);
        } else {
          localStorage.removeItem("nursing_admin_token");
          setIsAdminAuthenticated(false);
        }
      } catch (err) {
        localStorage.removeItem("nursing_admin_token");
        setIsAdminAuthenticated(false);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    verifySessions();
  }, []);

  const studentLogin = async (credentials: { password: string; userId?: string }) => {
    try {
      const res = await api.post("/auth/student-login", credentials);
      if (res.data.success && res.data.token) {
        localStorage.setItem("nursing_student_token", res.data.token);
        setIsStudentAuthenticated(true);
        setStudentUser(res.data.user);
        return { success: true, message: res.data.message };
      }
      return { success: false, message: res.data.message || "Authentication failed" };
    } catch (error: any) {
      const msg = error.response?.data?.message || "Invalid credentials. Please try again.";
      return { success: false, message: msg };
    }
  };

  const adminLogin = async (password: string) => {
    try {
      const res = await api.post("/auth/admin-login", { password });
      if (res.data.success && res.data.token) {
        localStorage.setItem("nursing_admin_token", res.data.token);
        setIsAdminAuthenticated(true);
        return { success: true, message: res.data.message };
      }
      return { success: false, message: res.data.message || "Admin login failed" };
    } catch (error: any) {
      const msg = error.response?.data?.message || "Invalid admin password";
      return { success: false, message: msg };
    }
  };

  const studentLogout = () => {
    localStorage.removeItem("nursing_student_token");
    setIsStudentAuthenticated(false);
    setStudentUser(null);
  };

  const adminLogout = () => {
    localStorage.removeItem("nursing_admin_token");
    setIsAdminAuthenticated(false);
  };

  return (
    <AuthContext.Provider
      value={{
        authMode,
        isStudentAuthenticated,
        studentUser,
        isAdminAuthenticated,
        loading,
        studentLogin,
        adminLogin,
        studentLogout,
        adminLogout,
        refreshAuthMode: fetchAuthMode,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
