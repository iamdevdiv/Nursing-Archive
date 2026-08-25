import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";

import { connectDB } from "./config/db.js";
import { Config } from "./models/Config.js";
import authRoutes from "./routes/auth.routes.js";
import pdfRoutes from "./routes/pdf.routes.js";
import adminRoutes from "./routes/admin.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from server or root directory
dotenv.config({ path: path.join(__dirname, ".env") });
dotenv.config({ path: path.join(__dirname, "../.env") });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware to ensure DB connection on every request (essential for serverless)
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error("[Database Middleware Error]", err.message);
    res.status(500).json({
      success: false,
      message: "Database connection failed",
      error: err.message,
    });
  }
});

// Seed initial default config if database is newly created
const initSystemConfig = async () => {
  try {
    const existing = await Config.findOne({ key: "system_config" });
    if (!existing) {
      const defaultUniversalHash = await bcrypt.hash("change-me-student", 10);
      const defaultAdminHash = await bcrypt.hash(
        process.env.ADMIN_DEFAULT_PASSWORD || "change-me-admin",
        10
      );

      await Config.create({
        key: "system_config",
        authMode: "universal",
        universalPasswordHash: defaultUniversalHash,
        adminPasswordHash: defaultAdminHash,
      });
      console.log(
        "[System Init] Seeded initial system configuration (Default Universal: change-me-student, Default Admin: change-me-admin)"
      );
    }
  } catch (err) {
    console.warn("[System Init Notice] Config check:", err.message);
  }
};

// Global Middleware
app.use(
  cors({
    origin: true, // Reflect request origin to support both localhost and vercel domains
    credentials: true,
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("dev"));

// Serve static uploads for local dev fallback
const uploadsPath = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsPath)) {
  try {
    fs.mkdirSync(uploadsPath, { recursive: true });
  } catch (_) {}
}
app.use("/uploads", express.static(uploadsPath));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/pdfs", pdfRoutes);
app.use("/api/admin", adminRoutes);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    status: "online",
    timestamp: new Date().toISOString(),
    service: "Nursing Archive API",
    storage: process.env.R2_BUCKET_NAME ? "Cloudflare R2" : "Local Disk",
  });
});

// Root greeting
app.get("/", (req, res) => {
  res.send("Nursing Archive API is running smoothly 🚀");
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("[Server Error]", err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

// Run local server when not in Vercel serverless environment
if (process.env.NODE_ENV !== "test" && !process.env.VERCEL) {
  connectDB().then(() => {
    initSystemConfig();
    app.listen(PORT, () => {
      console.log(`=============================================`);
      console.log(`🏥 Nursing Archive API Server running on port ${PORT}`);
      console.log(`🌐 Local endpoint: http://localhost:${PORT}/api`);
      console.log(`📦 Storage Engine: ${process.env.R2_BUCKET_NAME ? 'Cloudflare R2' : 'Local Disk (/server/uploads)'}`);
      console.log(`=============================================`);
    });
  });
}

export default app;
