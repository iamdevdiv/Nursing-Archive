import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import StudentArchivePage from "./pages/StudentArchivePage";
import AdminLayout from "./admin/AdminLayout";
import { PwaInstallPrompt } from "./components/PwaInstallPrompt";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Single Page Student Archive (No Navigation Bar) */}
          <Route path="/" element={<StudentArchivePage />} />

          {/* Admin Panel with distinct sections */}
          <Route path="/admin/*" element={<AdminLayout />} />

          {/* Catch-all redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <PwaInstallPrompt />
      </BrowserRouter>
    </AuthProvider>
  );
}
