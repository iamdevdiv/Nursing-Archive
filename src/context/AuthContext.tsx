import React, { createContext, useContext, useState, useEffect } from "react";
import api, { getAdminToken, getStudentToken } from "../services/api";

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
  maintenanceMode: boolean;
  maintenanceMessage: string;
  loading: boolean;
  studentLogin: (credentials: { password: string; userId?: string }) => Promise<{ success: boolean; message?: string }>;
  adminLogin: (password: string, rememberMe?: boolean) => Promise<{ success: boolean; message?: string }>;
  studentLogout: () => void;
  adminLogout: () => void;
  refreshAuthMode: () => Promise<void>;
  setMaintenanceModeState: (enabled: boolean, message?: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authMode, setAuthMode] = useState<"universal" | "user_based">("universal");
  const [isStudentAuthenticated, setIsStudentAuthenticated] = useState<boolean>(false);
  const [studentUser, setStudentUser] = useState<StudentUser | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState<string>(
    "Nursing Archive is currently undergoing scheduled maintenance and system optimization. Please check back shortly."
  );
  const [loading, setLoading] = useState<boolean>(true);

  // BroadcastChannel for cross-tab session synchronization (Admin session-only login)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof window !== "undefined" && "BroadcastChannel" in window) {
        channel = new BroadcastChannel("nursing_auth_channel");

        channel.onmessage = (event) => {
          const { type, token, maintenance, message } = event.data || {};
          if (type === "REQUEST_ADMIN_SESSION") {
            const currentToken = getAdminToken();
            if (currentToken && channel) {
              channel.postMessage({ type: "SYNC_ADMIN_SESSION", token: currentToken });
            }
          } else if (type === "SYNC_ADMIN_SESSION" && token) {
            if (!sessionStorage.getItem("nursing_admin_token") && !localStorage.getItem("nursing_admin_token")) {
              sessionStorage.setItem("nursing_admin_token", token);
              verifyAdminToken(token);
            }
          } else if (type === "ADMIN_LOGOUT") {
            localStorage.removeItem("nursing_admin_token");
            sessionStorage.removeItem("nursing_admin_token");
            setIsAdminAuthenticated(false);
          } else if (type === "MAINTENANCE_UPDATE") {
            if (typeof maintenance === "boolean") setMaintenanceMode(maintenance);
            if (typeof message === "string") setMaintenanceMessage(message);
          }
        };

        // If newly opened tab has no admin token in sessionStorage or localStorage, request from active tabs
        if (!getAdminToken()) {
          channel.postMessage({ type: "REQUEST_ADMIN_SESSION" });
        }
      }
    } catch (_) {}

    return () => {
      if (channel) channel.close();
    };
  }, []);

  const fetchAuthMode = async () => {
    try {
      const res = await api.get("/auth/mode");
      if (res.data) {
        if (res.data.authMode) {
          setAuthMode(res.data.authMode);
        }
        if (typeof res.data.maintenanceMode === "boolean") {
          setMaintenanceMode(res.data.maintenanceMode);
        }
        if (res.data.maintenanceMessage) {
          setMaintenanceMessage(res.data.maintenanceMessage);
        }
      }
    } catch (err) {
      console.warn("Failed to fetch auth mode:", err);
    }
  };

  const verifyAdminToken = async (token: string) => {
    try {
      const res = await api.get("/auth/admin-me", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.data.success) {
        setIsAdminAuthenticated(true);
        return true;
      }
    } catch (_) {}
    localStorage.removeItem("nursing_admin_token");
    sessionStorage.removeItem("nursing_admin_token");
    setIsAdminAuthenticated(false);
    return false;
  };

  const verifySessions = async () => {
    setLoading(true);
    await fetchAuthMode();

    const studentToken = getStudentToken();
    const adminToken = getAdminToken();

    // Verify student token (User logged in forever)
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

    // Verify admin token (Session or 30-day Remember Me)
    if (adminToken) {
      await verifyAdminToken(adminToken);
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
        // Forever login in localStorage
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

  const adminLogin = async (password: string, rememberMe: boolean = false) => {
    try {
      const res = await api.post("/auth/admin-login", { password, rememberMe });
      if (res.data.success && res.data.token) {
        if (rememberMe) {
          // Remember me for 30 days: persistent localStorage
          localStorage.setItem("nursing_admin_token", res.data.token);
          sessionStorage.removeItem("nursing_admin_token");
        } else {
          // Current window/session only: sessionStorage (cleared on browser close)
          sessionStorage.setItem("nursing_admin_token", res.data.token);
          localStorage.removeItem("nursing_admin_token");
        }

        setIsAdminAuthenticated(true);

        // Sync with any other open tabs
        try {
          if ("BroadcastChannel" in window) {
            const channel = new BroadcastChannel("nursing_auth_channel");
            channel.postMessage({ type: "SYNC_ADMIN_SESSION", token: res.data.token });
            channel.close();
          }
        } catch (_) {}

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
    sessionStorage.removeItem("nursing_admin_token");
    setIsAdminAuthenticated(false);

    try {
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel("nursing_auth_channel");
        channel.postMessage({ type: "ADMIN_LOGOUT" });
        channel.close();
      }
    } catch (_) {}
  };

  const setMaintenanceModeState = (enabled: boolean, message?: string) => {
    setMaintenanceMode(enabled);
    if (message) setMaintenanceMessage(message);

    try {
      if ("BroadcastChannel" in window) {
        const channel = new BroadcastChannel("nursing_auth_channel");
        channel.postMessage({
          type: "MAINTENANCE_UPDATE",
          maintenance: enabled,
          message: message || maintenanceMessage,
        });
        channel.close();
      }
    } catch (_) {}
  };

  return (
    <AuthContext.Provider
      value={{
        authMode,
        isStudentAuthenticated,
        studentUser,
        isAdminAuthenticated,
        maintenanceMode,
        maintenanceMessage,
        loading,
        studentLogin,
        adminLogin,
        studentLogout,
        adminLogout,
        refreshAuthMode: fetchAuthMode,
        setMaintenanceModeState,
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
